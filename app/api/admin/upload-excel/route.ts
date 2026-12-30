import { NextRequest, NextResponse } from 'next/server';
import { smartReplaceProductsByCategories } from '@/app/lib/store';
import { requireAdmin, checkRateLimit, clientIp } from '@/app/lib/security';
import { parseCatalogFile, MAX_UPLOAD_BYTES } from '@/app/lib/excel-import';

/**
 * Excel/CSV catalog update (the core workflow, unchanged):
 * laptop sheet replaces laptops only, PC sheet replaces PC only, with a
 * smart new/deleted/unchanged comparison, a pre-import backup and an audit entry.
 * Facebook publishing is a separate, explicitly confirmed step in the admin UI.
 */
export async function POST(req: NextRequest) {
    const auth = await requireAdmin(req);
    if ('error' in auth) return auth.error;

    const limited = await checkRateLimit(`upload:${clientIp(req)}:${auth.user.email}`, 20, 60 * 60);
    if (limited) return limited;

    try {
        const formData = await req.formData();
        const file = formData.get('file');
        if (!(file instanceof File)) {
            return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
        }
        if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
            return NextResponse.json(
                { error: `File must be between 1 byte and ${MAX_UPLOAD_BYTES / 1024 / 1024}MB` },
                { status: 400 }
            );
        }
        const name = file.name.toLowerCase();
        if (!name.endsWith('.xlsx') && !name.endsWith('.csv')) {
            return NextResponse.json({ error: 'Only .xlsx and .csv files are allowed' }, { status: 400 });
        }

        const buffer = Buffer.from(await file.arrayBuffer());
        let parsed;
        try {
            parsed = await parseCatalogFile(buffer, file.name);
        } catch (err) {
            return NextResponse.json(
                { error: err instanceof Error ? err.message : 'Could not parse file' },
                { status: 400 }
            );
        }

        if (parsed.categoriesToReplace.length === 0) {
            return NextResponse.json({ error: 'No valid products found in file.' }, { status: 400 });
        }

        const comparison = await smartReplaceProductsByCategories(
            parsed.categoriesToReplace,
            parsed.products,
            auth.user.email
        );

        return NextResponse.json({
            success: true,
            summary: {
                laptopsAdded: parsed.laptopsAdded,
                pcsAdded: parsed.pcsAdded,
                totalAdded: parsed.laptopsAdded + parsed.pcsAdded,
                categoriesReplaced: parsed.categoriesToReplace,
                comparison: {
                    new: comparison.new,
                    deleted: comparison.deleted,
                    unchanged: comparison.unchanged,
                },
            },
        });
    } catch (error) {
        console.error('Excel upload API error:', error);
        return NextResponse.json({ error: 'Failed to process file upload.' }, { status: 500 });
    }
}
