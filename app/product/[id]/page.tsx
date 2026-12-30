import React from 'react';
import { getProductById } from '@/app/lib/products';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, Phone, MessageCircle, Facebook } from 'lucide-react';
import { getSmartLaptopImage, getSmartPcImage, getStringHash } from '@/app/lib/image-utils';
import { FB_URL, STORE_PHONE_DISPLAY, STORE_PHONE_TEL, WHATSAPP_URL, formatPrice } from '@/app/lib/site';
import AddToCartButton from '@/app/components/AddToCartButton';

export const dynamic = 'force-dynamic';

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const product = await getProductById(id);
    if (!product) notFound();

    let finalImage = product.image;
    if (!finalImage || !finalImage.startsWith('http')) {
        const hash = getStringHash(product.model + '-' + product.id);
        finalImage =
            product.category === 'Laptop'
                ? getSmartLaptopImage(product.brand, product.model, hash)
                : getSmartPcImage(product.model, hash);
    }
    const imageSrc =
        finalImage ||
        (product.category === 'Laptop' ? '/images/laptops/HP.jpg' : '/images/pc/ram 8GB Crucial PC Used DDR4 2400.jpg');

    const backHref = product.category === 'Laptop' ? '/laptops' : '/pcs';
    const backLabel = product.category === 'Laptop' ? 'رجوع للابتوبات' : 'رجوع لقطع الكمبيوتر';
    const whatsappText = encodeURIComponent(`أهلاً، بسأل عن: ${product.model} (${formatPrice(product.price)} جنيه)`);

    const specChips = [
        product.cpu && { label: 'CPU', value: product.cpu },
        product.ram && { label: 'RAM', value: product.ram },
        product.ssd && { label: 'SSD', value: product.ssd },
        product.display && { label: 'Display', value: product.display },
    ].filter(Boolean) as { label: string; value: string }[];

    return (
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-8">
            <Link href={backHref} className="inline-flex items-center gap-2 text-sm text-muted hover:text-mint transition-colors mb-6">
                <ArrowRight className="w-4 h-4" />
                {backLabel}
            </Link>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div className="card overflow-hidden">
                    <div className="relative aspect-square bg-surface-2">
                        <Image
                            src={imageSrc}
                            alt={product.model}
                            fill
                            priority
                            sizes="(max-width: 1024px) 100vw, 50vw"
                            className="object-contain p-8"
                        />
                    </div>
                </div>

                <div>
                    <span className="badge bg-blue/10 text-blue">{product.brand}</span>
                    <h1 className="text-3xl sm:text-4xl font-extrabold mt-3 leading-tight" dir="auto">
                        {product.model}
                    </h1>
                    {product.section && <p className="text-blue font-medium mt-2">{product.section}</p>}

                    {specChips.length > 0 && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6">
                            {specChips.map((chip) => (
                                <div key={chip.label} className="card px-3.5 py-3 text-center">
                                    <div className="text-[11px] uppercase tracking-wide text-muted">{chip.label}</div>
                                    <div className="font-bold mt-0.5" dir="ltr">{chip.value}</div>
                                </div>
                            ))}
                        </div>
                    )}

                    <div className="card p-5 mt-6">
                        <h2 className="font-bold mb-2">المواصفات</h2>
                        <p className="text-muted leading-relaxed whitespace-pre-wrap" dir="auto">
                            {product.specs}
                        </p>
                    </div>

                    <div className="flex items-end gap-2 mt-7">
                        <span className="text-sm text-muted pb-1.5">السعر</span>
                        <span className="text-4xl font-extrabold text-mint">{formatPrice(product.price)}</span>
                        <span className="text-muted pb-1.5">جنيه</span>
                    </div>
                    <p className="text-sm text-muted mt-2">
                        التوفر والسعر النهائي بيتأكدوا بالتليفون أو واتساب قبل الشراء.
                    </p>

                    <AddToCartButton product={product} large className="w-full mt-6" />

                    <div className="flex flex-col sm:flex-row gap-3 mt-3">
                        <a href={STORE_PHONE_TEL} className="btn-primary flex-1 py-3.5">
                            <Phone className="w-4 h-4" />
                            <span dir="ltr">{STORE_PHONE_DISPLAY}</span>
                        </a>
                        <a
                            href={`${WHATSAPP_URL}?text=${whatsappText}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn-ghost flex-1 py-3.5"
                        >
                            <MessageCircle className="w-4 h-4 text-mint" />
                            اسأل على واتساب
                        </a>
                        <a
                            href={FB_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label="Facebook"
                            className="btn-ghost py-3.5 px-4"
                        >
                            <Facebook className="w-4 h-4 text-blue" />
                        </a>
                    </div>
                </div>
            </div>
        </div>
    );
}
