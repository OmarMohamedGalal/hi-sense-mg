import { NextRequest, NextResponse } from 'next/server';
import { getProducts, storeMode, listBackups, getAudit, getMeta } from '@/app/lib/store';
import { requireAdmin } from '@/app/lib/security';
import { facebookConfigured } from '@/app/lib/facebook';

export async function GET(req: NextRequest) {
    const auth = await requireAdmin(req);
    if ('error' in auth) return auth.error;
    try {
        const [products, backups, audit, lastImportAt] = await Promise.all([
            getProducts(),
            listBackups(),
            getAudit(15),
            getMeta('lastImportAt'),
        ]);
        return NextResponse.json({
            counts: {
                total: products.length,
                laptops: products.filter((p) => p.category.toLowerCase() === 'laptop').length,
                pcs: products.filter((p) => p.category.toLowerCase() === 'pc').length,
            },
            dbMode: storeMode(),
            lastImportAt,
            backups,
            audit,
            facebook: { configured: facebookConfigured() },
        });
    } catch (error) {
        console.error('Admin status error:', error);
        return NextResponse.json({ error: 'Failed to load status' }, { status: 500 });
    }
}
