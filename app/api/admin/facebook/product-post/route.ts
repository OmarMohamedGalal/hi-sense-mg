import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin, checkRateLimit, clientIp, cleanString } from '@/app/lib/security';
import { publishProductPost, facebookConfigured } from '@/app/lib/facebook';
import { getProductById } from '@/app/lib/store';

const MAX_PNG_BYTES = 8 * 1024 * 1024;
const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/**
 * Publish one product's post image (rendered in the admin browser canvas)
 * to the Facebook Page. Same guards as the catalog post/reel routes:
 * requireAdmin (auth + origin + DB role check), rate limit, exact caption
 * confirmed in the UI, per-product duplicate guard in publishProductPost.
 * The image itself is admin-generated; we still validate PNG magic + size
 * and that the product really exists before anything reaches Facebook.
 */
export async function POST(req: NextRequest) {
    const auth = await requireAdmin(req);
    if ('error' in auth) return auth.error;
    if (!facebookConfigured()) {
        return NextResponse.json({ error: 'Facebook is not configured on the server' }, { status: 503 });
    }
    const limited = await checkRateLimit(`fb-product-post:${clientIp(req)}:${auth.user.email}`, 10, 60 * 60);
    if (limited) return limited;
    try {
        const formData = await req.formData();
        const file = formData.get('image');
        if (!(file instanceof File)) {
            return NextResponse.json({ error: 'No image uploaded' }, { status: 400 });
        }
        if (file.size === 0 || file.size > MAX_PNG_BYTES) {
            return NextResponse.json({ error: 'Image must be under 8MB' }, { status: 400 });
        }
        const buffer = Buffer.from(await file.arrayBuffer());
        if (buffer.length < PNG_MAGIC.length || !PNG_MAGIC.every((b, i) => buffer[i] === b)) {
            return NextResponse.json({ error: 'Image must be a PNG file' }, { status: 400 });
        }
        const productId = cleanString(formData.get('productId'), 100);
        const product = productId ? await getProductById(productId) : undefined;
        if (!product) {
            return NextResponse.json({ error: 'Product not found' }, { status: 404 });
        }
        const caption = cleanString(formData.get('caption'), 2000) || undefined;
        const force = formData.get('force') === 'true';
        const result = await publishProductPost(auth.user.email, product, buffer, {
            force,
            textOverride: caption,
        });
        return NextResponse.json({ success: true, ...result });
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Publish failed';
        const status = message.startsWith('DUPLICATE') ? 409 : 502;
        return NextResponse.json({ error: message.replace(/^DUPLICATE: /, '') }, { status });
    }
}
