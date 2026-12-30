import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/app/lib/security';
import { facebookHealth } from '@/app/lib/facebook';

export async function GET(req: NextRequest) {
    const auth = await requireAdmin(req);
    if ('error' in auth) return auth.error;
    try {
        return NextResponse.json(await facebookHealth());
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Health check failed';
        return NextResponse.json({ error: message }, { status: 502 });
    }
}
