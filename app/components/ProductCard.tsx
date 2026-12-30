"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Pencil, Trash2, Laptop, Cpu } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { getSmartLaptopImage, getSmartPcImage, getStringHash } from '../lib/image-utils';
import { formatPrice } from '../lib/site';
import AddToCartButton from './AddToCartButton';
import type { StoreProduct } from '../lib/types';

interface ProductCardProps {
    product: StoreProduct;
    onDeleteClick?: (product: StoreProduct) => void;
    onEditClick?: (product: StoreProduct) => void;
}

export default function ProductCard({ product, onDeleteClick, onEditClick }: ProductCardProps) {
    const { t } = useLanguage();
    const { isAdmin } = useAuth();
    const [imageError, setImageError] = useState(false);

    let finalImage = product.image;
    if (!finalImage || !finalImage.startsWith('http')) {
        const hash = getStringHash(product.model + '-' + product.id);
        finalImage =
            product.category === 'Laptop'
                ? getSmartLaptopImage(product.brand, product.model, hash)
                : getSmartPcImage(product.model, hash);
    }
    const imageSrc = !imageError && finalImage ? finalImage : null;

    return (
        <article className="card card-hover overflow-hidden flex flex-col group">
            <div className="relative aspect-[4/3] bg-[#f6f5f0]">
                {imageSrc ? (
                    <Image
                        src={imageSrc}
                        alt={product.model}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className="object-contain p-5 group-hover:scale-[1.06] transition-transform duration-500 ease-out"
                        onError={() => setImageError(true)}
                    />
                ) : (
                    <div className="absolute inset-0 flex items-center justify-center text-muted">
                        {product.category === 'Laptop' ? <Laptop className="w-14 h-14" /> : <Cpu className="w-14 h-14" />}
                    </div>
                )}
                {isAdmin && (onEditClick || onDeleteClick) && (
                    <div className="absolute top-2.5 end-2.5 flex gap-1.5">
                        {onEditClick && (
                            <button
                                type="button"
                                onClick={() => onEditClick(product)}
                                aria-label={`${t('edit')} ${product.model}`}
                                className="p-2 rounded-full bg-white/90 backdrop-blur shadow-sm text-navy hover:bg-navy hover:text-white transition-colors"
                            >
                                <Pencil className="w-4 h-4" />
                            </button>
                        )}
                        {onDeleteClick && (
                            <button
                                type="button"
                                onClick={() => onDeleteClick(product)}
                                aria-label={`${t('delete')} ${product.model}`}
                                className="p-2 rounded-full bg-white/90 backdrop-blur shadow-sm text-red-600 hover:bg-red-500 hover:text-white transition-colors"
                            >
                                <Trash2 className="w-4 h-4" />
                            </button>
                        )}
                    </div>
                )}
            </div>

            <div className="p-4 flex flex-col gap-2 flex-grow">
                <span className="badge bg-navy/5 text-navy w-fit">{product.brand}</span>
                <h3 className="font-bold leading-snug" dir="auto">{product.model}</h3>
                <p className="text-sm text-muted leading-relaxed line-clamp-2" dir="auto">
                    {product.specs}
                </p>
                <div className="mt-auto pt-3 flex items-end justify-between gap-2">
                    <div>
                        <div className="text-[11px] uppercase tracking-wide text-muted">{t('price')}</div>
                        <div className="text-xl font-extrabold text-navy">
                            {formatPrice(product.price)}{' '}
                            <span className="text-xs font-semibold text-muted">{t('egp')}</span>
                        </div>
                    </div>
                    <Link
                        href={`/product/${product.id}`}
                        className="px-4 py-2 rounded-full border border-line text-sm font-semibold text-navy hover:bg-navy hover:text-white hover:border-navy active:scale-[0.97] transition"
                    >
                        {t('viewDetails')}
                    </Link>
                </div>
                <AddToCartButton product={product} className="w-full mt-3" />
            </div>
        </article>
    );
}
