import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/app/lib/security';
import { catalogPreview } from '@/app/lib/facebook';

/** Exact text that would be published, for the admin confirm dialog. */
export async function GET(req: NextRequest) {
    const auth = await requireAdmin(req);
    if ('error' in auth) return auth.error;
    try {
        return NextResponse.json(await catalogPreview());
    } catch (error) {
        console.error('Facebook preview error:', error);
        return NextResponse.json({ error: 'Failed to build preview' }, { status: 500 });
    }
}
