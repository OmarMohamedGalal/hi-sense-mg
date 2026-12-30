import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { getProducts, insertProduct, addAudit } from '@/app/lib/store';
import { requireAdmin, readJsonBody, cleanString, validCategory, validPrice, validImage } from '@/app/lib/security';
import { pickLaptopImage, pickPcImage } from '@/app/lib/product-images';

export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const categoryParam = searchParams.get('category');
    const category = categoryParam ? validCategory(categoryParam) ?? undefined : undefined;
    if (categoryParam && !category) {
        return NextResponse.json({ error: 'Invalid category' }, { status: 400 });
    }
    try {
        const products = await getProducts(category);
        return NextResponse.json(products);
    } catch (error) {
        console.error('GET products error:', error);
        return NextResponse.json({ error: 'Failed to fetch products' }, { status: 500 });
    }
}

export async function POST(req: NextRequest) {
    const auth = await requireAdmin(req);
    if ('error' in auth) return auth.error;

    try {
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

        const product = {
            id: crypto.randomUUID(),
            category: category as string,
            brand,
            model,
            specs,
            price: price as number,
            section,
            image:
                image ||
                (category === 'Laptop'
                    ? pickLaptopImage(brand, model, price as number)
                    : pickPcImage(model, Math.floor(Math.random() * 100))),
        };

        await insertProduct(product);
        await addAudit('product_create', auth.user.email, `${product.category}: ${product.model}`);
        return NextResponse.json({ success: true, product }, { status: 201 });
    } catch (error) {
        console.error('POST products error:', error);
        return NextResponse.json({ error: 'Failed to save product.' }, { status: 500 });
    }
}
