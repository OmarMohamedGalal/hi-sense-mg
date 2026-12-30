import { NextRequest, NextResponse } from 'next/server';
import { productExists, deleteProduct, updateProduct, addAudit } from '@/app/lib/store';
import { requireAdmin, readJsonBody, cleanString, validCategory, validPrice, validImage } from '@/app/lib/security';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function DELETE(req: NextRequest, context: { params: Promise<{ id: string }> }) {
    const auth = await requireAdmin(req);
    if ('error' in auth) return auth.error;
    try {
        const { id } = await context.params;
        if (!UUID_RE.test(id) || !(await productExists(id))) {
            return NextResponse.json({ error: 'Product not found' }, { status: 404 });
        }
        await deleteProduct(id);
        await addAudit('product_delete', auth.user.email, id);
        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('DELETE product error:', error);
        return NextResponse.json({ error: 'Failed to delete product.' }, { status: 500 });
    }
}

export async function PUT(req: NextRequest, context: { params: Promise<{ id: string }> }) {
    const auth = await requireAdmin(req);
    if ('error' in auth) return auth.error;
    try {
        const { id } = await context.params;
        if (!UUID_RE.test(id) || !(await productExists(id))) {
            return NextResponse.json({ error: 'Product not found' }, { status: 404 });
        }
        const body = await readJsonBody(req);
        if (!body) return NextResponse.json({ error: 'Invalid request' }, { status: 400 });

        const model = cleanString(body.model, 200);
        const specs = cleanString(body.specs, 500);
        const brand = cleanString(body.brand, 60) || 'Generic';
        const section = cleanString(body.section, 120) || null;
        const category = validCategory(body.category);
        const price = validPrice(body.price);
        const imageInput = cleanString(body.image, 500);
        const image = imageInput ? validImage(imageInput) : null;

        const errors: Record<string, string> = {};
        if (!model) errors.model = 'Model is required';
        if (!specs) errors.specs = 'Specifications are required';
        if (!category) errors.category = 'Category must be Laptop or PC';
        if (price === null) errors.price = 'Price must be between 1 and 10,000,000';
        if (imageInput && !image) errors.image = 'Image must be a local /images/ path or an https URL';
        if (Object.keys(errors).length > 0) {
            return NextResponse.json({ error: 'Validation failed', details: errors }, { status: 400 });
        }

        await updateProduct(id, {
            category: category as string,
            brand,
            model,
            specs,
            price: price as number,
            section,
            ...(image ? { image } : {}),
        });
        await addAudit('product_update', auth.user.email, `${category}: ${model}`);
        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('PUT product error:', error);
        return NextResponse.json({ error: 'Failed to update product.' }, { status: 500 });
    }
}
