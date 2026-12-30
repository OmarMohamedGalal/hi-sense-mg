import crypto from 'crypto';
import { getProducts, getMeta, setMeta, addAudit } from './store';
import { generateCatalogPostText, generateProductPostText, generateReelCaption } from './post-text';
import type { StoreProduct } from './types';

/**
 * Server-side Facebook Page publishing via the Graph API.
 * The page access token comes only from env and is never returned or logged.
 * Publishing is always an explicit admin action with an exact-text preview +
 * confirmation in the UI; nothing here runs automatically.
 */

export const GRAPH_VERSION = 'v21.0';
const GRAPH_BASE = `https://graph.facebook.com/${GRAPH_VERSION}`;
const DUPLICATE_WINDOW_MS = 60 * 60 * 1000;

export function facebookConfigured(): boolean {
    return !!(process.env.FACEBOOK_PAGE_ID && process.env.FACEBOOK_PAGE_ACCESS_TOKEN);
}

function pageConfig(): { pageId: string; token: string } {
    const pageId = process.env.FACEBOOK_PAGE_ID;
    const token = process.env.FACEBOOK_PAGE_ACCESS_TOKEN;
    if (!pageId || !token) {
        throw new Error('Facebook is not configured (FACEBOOK_PAGE_ID / FACEBOOK_PAGE_ACCESS_TOKEN)');
    }
    return { pageId, token };
}

export interface CatalogPreview {
    postText: string;
    reelCaption: string;
    counts: { total: number; laptops: number; pcs: number };
    configured: boolean;
}

export async function catalogPreview(products?: StoreProduct[]): Promise<CatalogPreview> {
    const items = products ?? (await getProducts());
    return {
        postText: generateCatalogPostText(items),
        reelCaption: generateReelCaption(items),
        counts: {
            total: items.length,
            laptops: items.filter((p) => p.category.toLowerCase() === 'laptop').length,
            pcs: items.filter((p) => p.category.toLowerCase() === 'pc').length,
        },
        configured: facebookConfigured(),
    };
}

function catalogHash(kind: string, products: StoreProduct[]): string {
    const canonical = products
        .map((p) => `${p.category}|${p.model}|${p.price}`)
        .sort()
        .join('\n');
    return crypto.createHash('sha256').update(`${kind}\n${canonical}`).digest('hex');
}

async function checkDuplicate(kind: string, products: StoreProduct[], force: boolean): Promise<string> {
    const hash = catalogHash(kind, products);
    if (force) return hash;
    const lastHash = await getMeta(`fb:last:${kind}:hash`);
    const lastAt = Number((await getMeta(`fb:last:${kind}:at`)) || 0);
    if (lastHash === hash && Date.now() - lastAt < DUPLICATE_WINDOW_MS) {
        throw new Error('DUPLICATE: identical catalog was already published within the last hour');
    }
    return hash;
}

async function recordPublish(kind: string, hash: string): Promise<void> {
    await setMeta(`fb:last:${kind}:hash`, hash);
    await setMeta(`fb:last:${kind}:at`, String(Date.now()));
}

interface GraphError { message?: string; code?: number }

async function graphJson(response: Response): Promise<Record<string, unknown>> {
    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    if (!response.ok || data.error) {
        const err = (data.error || {}) as GraphError;
        throw new Error(`Facebook API error${err.code ? ` ${err.code}` : ''}: ${err.message || response.statusText}`);
    }
    return data;
}

export interface PublishResult {
    id: string;
    url: string;
    text: string;
    kind: 'post' | 'reel' | 'video';
}

export interface CatalogPostImage {
    buffer: Buffer;
    contentType: 'image/png' | 'image/jpeg';
}

/** Graph attached_media params for a multi-photo feed post (pure, testable). */
export function buildAttachedMediaParams(mediaIds: string[]): Record<string, string> {
    const params: Record<string, string> = {};
    mediaIds.forEach((id, i) => {
        params[`attached_media[${i}]`] = JSON.stringify({ media_fbid: id });
    });
    return params;
}

/**
 * Publish the catalog post with the featured products' post images attached
 * (rendered in the admin browser with the approved single-product design).
 * Multi-photo flow: upload each photo unpublished, then one feed post with
 * the exact confirmed caption + attached_media. A single image uses the
 * plain photo endpoint with the caption.
 */
export async function publishCatalogPost(
    actor: string,
    images: CatalogPostImage[],
    options: { force?: boolean; textOverride?: string } = {}
): Promise<PublishResult> {
    const { pageId, token } = pageConfig();
    const products = await getProducts();
    if (products.length === 0) throw new Error('No products to publish');
    if (images.length === 0) throw new Error('No product images to publish');
    const hash = await checkDuplicate('post', products, !!options.force);
    const text = options.textOverride?.slice(0, 2000) || generateCatalogPostText(products);

    const uploadPhoto = async (image: CatalogPostImage, published: boolean): Promise<string> => {
        const form = new FormData();
        const ext = image.contentType === 'image/png' ? 'png' : 'jpg';
        form.set('source', new Blob([new Uint8Array(image.buffer)], { type: image.contentType }), `hi-sense-product.${ext}`);
        if (!published) form.set('published', 'false');
        if (published) form.set('caption', text);
        form.set('access_token', token);
        const data = await graphJson(
            await fetch(`${GRAPH_BASE}/${encodeURIComponent(pageId)}/photos`, {
                method: 'POST',
                body: form,
                signal: AbortSignal.timeout(30000),
            })
        );
        return String(data.post_id || data.id || '');
    };

    try {
        let postId = '';
        if (images.length === 1) {
            postId = await uploadPhoto(images[0], true);
        } else {
            // Upload unpublished in small parallel batches, keep order.
            const mediaIds: string[] = new Array(images.length).fill('');
            const BATCH = 5;
            for (let i = 0; i < images.length; i += BATCH) {
                const batch = images.slice(i, i + BATCH);
                const ids = await Promise.all(batch.map((image) => uploadPhoto(image, false)));
                ids.forEach((id, j) => {
                    mediaIds[i + j] = id;
                });
            }
            if (mediaIds.some((id) => !id)) throw new Error('Facebook did not return an id for every photo');
            const form = new FormData();
            form.set('message', text);
            for (const [key, value] of Object.entries(buildAttachedMediaParams(mediaIds))) {
                form.set(key, value);
            }
            form.set('access_token', token);
            const data = await graphJson(
                await fetch(`${GRAPH_BASE}/${encodeURIComponent(pageId)}/feed`, {
                    method: 'POST',
                    body: form,
                    signal: AbortSignal.timeout(30000),
                })
            );
            postId = String(data.id || '');
        }
        const url = postId ? `https://www.facebook.com/${postId}` : 'https://www.facebook.com/';
        await recordPublish('post', hash);
        await addAudit('facebook_post', actor, `${images.length} product images — ${url}`);
        return { id: postId, url, text, kind: 'post' };
    } catch (err) {
        await addAudit('facebook_post_failed', actor, err instanceof Error ? err.message : 'unknown');
        throw err;
    }
}

/**
 * Publish an MP4 as a Reel via the resumable video_reels flow
 * (start -> upload -> finish). If the start phase itself is rejected (e.g.
 * token lacks the reels permission) we fall back to /videos, which publishes
 * a regular video post — the result kind says which path was used.
 * We never fall back after bytes were uploaded, to avoid double publishing.
 */
export async function publishCatalogReel(
    actor: string,
    video: Buffer,
    options: { force?: boolean; captionOverride?: string } = {}
): Promise<PublishResult> {
    const { pageId, token } = pageConfig();
    const products = await getProducts();
    const hash = await checkDuplicate('reel', products, !!options.force);
    const caption = options.captionOverride?.slice(0, 2000) || generateReelCaption(products);

    try {
        // Phase 1: start
        const startForm = new FormData();
        startForm.set('upload_phase', 'start');
        startForm.set('access_token', token);
        let start: Record<string, unknown>;
        try {
            start = await graphJson(
                await fetch(`${GRAPH_BASE}/${encodeURIComponent(pageId)}/video_reels`, { method: 'POST', body: startForm, signal: AbortSignal.timeout(20000) })
            );
        } catch {
            // Reels endpoint unavailable for this token/page: publish as video.
            return publishAsVideo(actor, pageId, token, video, caption, hash);
        }
        const videoId = String(start.video_id || '');
        const uploadUrl = String(start.upload_url || '');
        if (!videoId || !uploadUrl) {
            return publishAsVideo(actor, pageId, token, video, caption, hash);
        }

        // Phase 2: upload bytes to the returned URL.
        const uploadRes = await fetch(uploadUrl, {
            method: 'POST',
            headers: {
                Authorization: `OAuth ${token}`,
                offset: '0',
                file_size: String(video.length),
                'Content-Type': 'application/octet-stream',
            },
            body: new Uint8Array(video),
            signal: AbortSignal.timeout(45000),
        });
        await graphJson(uploadRes);

        // Phase 3: finish + publish.
        const finishForm = new FormData();
        finishForm.set('upload_phase', 'finish');
        finishForm.set('video_id', videoId);
        finishForm.set('video_state', 'PUBLISHED');
        finishForm.set('description', caption);
        finishForm.set('access_token', token);
        await graphJson(
            await fetch(`${GRAPH_BASE}/${encodeURIComponent(pageId)}/video_reels`, { method: 'POST', body: finishForm, signal: AbortSignal.timeout(30000) })
        );

        const url = `https://www.facebook.com/reel/${videoId}`;
        await recordPublish('reel', hash);
        await addAudit('facebook_reel', actor, url);
        return { id: videoId, url, text: caption, kind: 'reel' };
    } catch (err) {
        await addAudit('facebook_reel_failed', actor, err instanceof Error ? err.message : 'unknown');
        throw err;
    }
}

async function publishAsVideo(
    actor: string,
    pageId: string,
    token: string,
    video: Buffer,
    caption: string,
    hash: string
): Promise<PublishResult> {
    const form = new FormData();
    form.set('source', new Blob([new Uint8Array(video)], { type: 'video/mp4' }), 'hi-sense-reel.mp4');
    form.set('description', caption);
    form.set('access_token', token);
    const data = await graphJson(
        await fetch(`${GRAPH_BASE}/${encodeURIComponent(pageId)}/videos`, { method: 'POST', body: form, signal: AbortSignal.timeout(45000) })
    );
    const id = String(data.id || '');
    const url = id ? `https://www.facebook.com/${id}` : 'https://www.facebook.com/';
    await recordPublish('reel', hash);
    await addAudit('facebook_video_fallback', actor, url);
    return { id, url, text: caption, kind: 'video' };
}


/**
 * Publish a single-product photo post. The PNG is rendered in the admin
 * browser (canvas shapes Arabic correctly; server Satori does not) and
 * validated by the route (admin auth + origin + rate limit + PNG magic +
 * size cap + product must exist). Duplicate guard is per product+price+
 * caption for one hour, same pattern as the catalog post.
 */
export async function publishProductPost(
    actor: string,
    product: StoreProduct,
    png: Buffer,
    options: { force?: boolean; textOverride?: string } = {}
): Promise<PublishResult> {
    const { pageId, token } = pageConfig();
    const text = options.textOverride?.slice(0, 2000) || generateProductPostText(product);
    const hash = crypto
        .createHash('sha256')
        .update(`product\n${product.id}|${product.model}|${product.price}\n${text}`)
        .digest('hex');
    const metaKey = `fb:last:product:${product.id}`;
    if (!options.force) {
        const lastHash = await getMeta(`${metaKey}:hash`);
        const lastAt = Number((await getMeta(`${metaKey}:at`)) || 0);
        if (lastHash === hash && Date.now() - lastAt < DUPLICATE_WINDOW_MS) {
            throw new Error('DUPLICATE: identical product post was already published within the last hour');
        }
    }

    const form = new FormData();
    form.set('source', new Blob([new Uint8Array(png)], { type: 'image/png' }), 'hi-sense-product.png');
    form.set('caption', text);
    form.set('access_token', token);

    try {
        const data = await graphJson(
            await fetch(`${GRAPH_BASE}/${encodeURIComponent(pageId)}/photos`, { method: 'POST', body: form })
        );
        const postId = String(data.post_id || data.id || '');
        const url = postId ? `https://www.facebook.com/${postId}` : 'https://www.facebook.com/';
        await setMeta(`${metaKey}:hash`, hash);
        await setMeta(`${metaKey}:at`, String(Date.now()));
        await addAudit('facebook_product_post', actor, `${product.model} — ${url}`);
        return { id: postId, url, text, kind: 'post' };
    } catch (err) {
        await addAudit('facebook_product_post_failed', actor, err instanceof Error ? err.message : 'unknown');
        throw err;
    }
}

export interface FacebookHealth {
    configured: boolean;
    pageId: string | null;
    tokenPageId: string | null;
    tokenPageName: string | null;
    pageMatches: boolean;
    scopes: string[];
    canPublish: boolean;
    problems: string[];
}

/** Diagnose the configured page token without ever exposing it. */
export async function facebookHealth(): Promise<FacebookHealth> {
    const pageId = process.env.FACEBOOK_PAGE_ID || null;
    const token = process.env.FACEBOOK_PAGE_ACCESS_TOKEN || '';
    const health: FacebookHealth = {
        configured: !!(pageId && token),
        pageId,
        tokenPageId: null,
        tokenPageName: null,
        pageMatches: false,
        scopes: [],
        canPublish: false,
        problems: [],
    };
    if (!health.configured) {
        health.problems.push('FACEBOOK_PAGE_ID أو FACEBOOK_PAGE_ACCESS_TOKEN مش موجودين على السيرفر.');
        return health;
    }
    try {
        const me = await graphJson(
            await fetch(`${GRAPH_BASE}/me?fields=id,name&access_token=${encodeURIComponent(token)}`, {
                signal: AbortSignal.timeout(15000),
            })
        );
        health.tokenPageId = String(me.id || '') || null;
        health.tokenPageName = String(me.name || '') || null;
        health.pageMatches = health.tokenPageId === pageId;
        if (!health.pageMatches) {
            health.problems.push(
                `التوكن بتاع «${health.tokenPageName || health.tokenPageId}» مش بتاع الصفحة المضبوطة على الموقع. خد توكن صفحة Hi-sense MG من me/accounts.`
            );
        }
    } catch (err) {
        health.problems.push(err instanceof Error ? err.message : 'التوكن مش شغال.');
        return health;
    }
    try {
        const dbg = await graphJson(
            await fetch(
                `${GRAPH_BASE}/debug_token?input_token=${encodeURIComponent(token)}&access_token=${encodeURIComponent(token)}`,
                { signal: AbortSignal.timeout(15000) }
            )
        );
        const data = (dbg.data || {}) as Record<string, unknown>;
        health.scopes = Array.isArray(data.scopes) ? data.scopes.map(String) : [];
    } catch {
        // debug_token may require an app token; scopes stay unknown.
    }
    if (health.scopes.length > 0 && !health.scopes.includes('pages_manage_posts')) {
        health.problems.push(
            'صلاحية pages_manage_posts مش مفعّلة في التوكن. ولّد توكن مستخدم جديد وفعّل pages_show_list وpages_read_engagement وpages_manage_posts واختار صفحة Hi-sense MG، وبعدين خد توكن الصفحة من me/accounts.'
        );
    }
    health.canPublish = health.pageMatches && health.problems.length === 0;
    return health;
}
