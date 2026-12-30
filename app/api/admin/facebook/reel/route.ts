import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin, checkRateLimit, clientIp, cleanString } from '@/app/lib/security';
import { publishCatalogReel, facebookConfigured } from '@/app/lib/facebook';

export const maxDuration = 60;

const MAX_VIDEO_BYTES = 4 * 1024 * 1024; // Vercel serverless request body limit ~4.5MB

/**
 * Accepts an MP4 generated in the admin browser (canvas + MediaRecorder)
 * and publishes it as a Facebook Reel (see app/lib/facebook.ts).
 */
export async function POST(req: NextRequest) {
    const auth = await requireAdmin(req);
    if ('error' in auth) return auth.error;
    if (!facebookConfigured()) {
        return NextResponse.json({ error: 'Facebook is not configured on the server' }, { status: 503 });
    }
    const limited = await checkRateLimit(`fb-reel:${clientIp(req)}:${auth.user.email}`, 10, 60 * 60);
    if (limited) return limited;
    try {
        const formData = await req.formData();
        const file = formData.get('video');
        if (!(file instanceof File)) {
            return NextResponse.json({ error: 'No video uploaded' }, { status: 400 });
        }
        if (file.size === 0 || file.size > MAX_VIDEO_BYTES) {
            return NextResponse.json({ error: 'Video must be under 4MB' }, { status: 400 });
        }
        const buffer = Buffer.from(await file.arrayBuffer());
        // MP4 magic: bytes 4-8 are the "ftyp" box type.
        if (buffer.length < 12 || buffer.toString('ascii', 4, 8) !== 'ftyp') {
            return NextResponse.json({ error: 'Video must be an MP4 file' }, { status: 400 });
        }
        const caption = cleanString(formData.get('caption'), 2000) || undefined;
        const force = formData.get('force') === 'true';
        const result = await publishCatalogReel(auth.user.email, buffer, {
            force,
            captionOverride: caption,
        });
        return NextResponse.json({ success: true, ...result });
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Publish failed';
        const status = message.startsWith('DUPLICATE') ? 409 : 502;
        return NextResponse.json({ error: message.replace(/^DUPLICATE: /, '') }, { status });
    }
}
