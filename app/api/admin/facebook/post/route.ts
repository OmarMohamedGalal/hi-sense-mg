import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin, checkRateLimit, clientIp, cleanString } from '@/app/lib/security';
import { publishCatalogPost, facebookConfigured, type CatalogPostImage } from '@/app/lib/facebook';
import { FEATURED_IMAGE_MAX } from '@/app/lib/post-text';

export const maxDuration = 60;

const MAX_TOTAL_BYTES = 3.8 * 1024 * 1024; // stay under Vercel's ~4.5MB body limit
const MAX_IMAGE_BYTES = 1.5 * 1024 * 1024;
const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG_MAGIC = [0xff, 0xd8, 0xff];

function imageType(buffer: Buffer): CatalogPostImage['contentType'] | null {
    if (buffer.length >= PNG_MAGIC.length && PNG_MAGIC.every((b, i) => buffer[i] === b)) return 'image/png';
    if (buffer.length >= JPEG_MAGIC.length && JPEG_MAGIC.every((b, i) => buffer[i] === b)) return 'image/jpeg';
    return null;
}

/**
 * Publish the catalog post with featured-product images attached.
 * Multipart: caption (exact text confirmed in the admin dialog), force,
 * images[] (product-post JPEGs rendered in the admin browser).
 * Guards: requireAdmin (auth + origin + DB role), rate limit, image
 * count/size/magic validation, duplicate guard in publishCatalogPost.
 */
export async function POST(req: NextRequest) {
    const auth = await requireAdmin(req);
    if ('error' in auth) return auth.error;
    if (!facebookConfigured()) {
        return NextResponse.json({ error: 'Facebook is not configured on the server' }, { status: 503 });
    }
    const limited = await checkRateLimit(`fb-post:${clientIp(req)}:${auth.user.email}`, 10, 60 * 60);
    if (limited) return limited;
    try {
        const formData = await req.formData();
        const files = formData.getAll('images').filter((f): f is File => f instanceof File);
        if (files.length === 0) {
            return NextResponse.json({ error: 'No product images uploaded. Refresh the admin page and retry.' }, { status: 400 });
        }
        if (files.length > FEATURED_IMAGE_MAX) {
            return NextResponse.json({ error: `Too many images (max ${FEATURED_IMAGE_MAX})` }, { status: 400 });
        }
        const images: CatalogPostImage[] = [];
        let total = 0;
        for (const file of files) {
            if (file.size === 0 || file.size > MAX_IMAGE_BYTES) {
                return NextResponse.json({ error: 'Each image must be under 1.5MB' }, { status: 400 });
            }
            total += file.size;
            if (total > MAX_TOTAL_BYTES) {
                return NextResponse.json({ error: 'Images total is too large to upload' }, { status: 400 });
            }
            const buffer = Buffer.from(await file.arrayBuffer());
            const contentType = imageType(buffer);
            if (!contentType) {
                return NextResponse.json({ error: 'Images must be PNG or JPEG files' }, { status: 400 });
            }
            images.push({ buffer, contentType });
        }
        const result = await publishCatalogPost(auth.user.email, images, {
            force: formData.get('force') === 'true',
            // The exact text the admin confirmed in the preview dialog.
            textOverride: cleanString(formData.get('caption'), 2000) || undefined,
        });
        return NextResponse.json({ success: true, ...result, imageCount: images.length });
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Publish failed';
        const status = message.startsWith('DUPLICATE') ? 409 : 502;
        return NextResponse.json({ error: message.replace(/^DUPLICATE: /, '') }, { status });
    }
}
