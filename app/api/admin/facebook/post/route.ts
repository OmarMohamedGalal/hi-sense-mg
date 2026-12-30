import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin, checkRateLimit, clientIp, readJsonBody, cleanString } from '@/app/lib/security';
import { publishCatalogPost, facebookConfigured } from '@/app/lib/facebook';

export async function POST(req: NextRequest) {
    const auth = await requireAdmin(req);
    if ('error' in auth) return auth.error;
    if (!facebookConfigured()) {
        return NextResponse.json({ error: 'Facebook is not configured on the server' }, { status: 503 });
    }
    const limited = await checkRateLimit(`fb-post:${clientIp(req)}:${auth.user.email}`, 10, 60 * 60);
    if (limited) return limited;
    try {
        const body = (await readJsonBody(req, 8192)) || {};
        const result = await publishCatalogPost(auth.user.email, {
            force: body.force === true,
            // The exact text the admin confirmed in the preview dialog.
            textOverride: cleanString(body.text, 2000) || undefined,
        });
        return NextResponse.json({ success: true, ...result });
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Publish failed';
        const status = message.startsWith('DUPLICATE') ? 409 : 502;
        return NextResponse.json({ error: message.replace(/^DUPLICATE: /, '') }, { status });
    }
}
