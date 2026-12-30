import { NextRequest, NextResponse } from 'next/server';
import { rollbackLatestBackup, addAudit } from '@/app/lib/store';
import { requireAdmin, checkRateLimit, clientIp } from '@/app/lib/security';

/** Restore the most recent pre-import catalog backup. */
export async function POST(req: NextRequest) {
    const auth = await requireAdmin(req);
    if ('error' in auth) return auth.error;
    const limited = await checkRateLimit(`rollback:${clientIp(req)}:${auth.user.email}`, 10, 60 * 60);
    if (limited) return limited;
    try {
        const result = await rollbackLatestBackup();
        if (!result) {
            return NextResponse.json({ error: 'No backup available' }, { status: 404 });
        }
        await addAudit('rollback', auth.user.email, `restored ${result.count} products from ${result.ts}`);
        return NextResponse.json({ success: true, restored: result });
    } catch (error) {
        console.error('Rollback error:', error);
        return NextResponse.json({ error: 'Rollback failed' }, { status: 500 });
    }
}
