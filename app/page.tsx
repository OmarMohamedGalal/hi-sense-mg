"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Laptop, Cpu, ArrowLeft, ArrowRight, Phone, MessageCircle, Facebook, MapPin } from 'lucide-react';
import { useLanguage } from './context/LanguageContext';
import ProductCard from './components/ProductCard';
import { FB_URL, STORE_PHONE_DISPLAY, STORE_PHONE_TEL, WHATSAPP_URL } from './lib/site';
import type { StoreProduct } from './lib/types';

export default function Home() {
    const { t, isRTL } = useLanguage();
    const [products, setProducts] = useState<StoreProduct[] | null>(null);
    const [error, setError] = useState(false);

    useEffect(() => {
        let cancelled = false;
        fetch('/api/products')
            .then(async (res) => {
                if (!res.ok) throw new Error('fetch failed');
                return res.json();
            })
            .then((data) => {
                if (!cancelled) setProducts(Array.isArray(data) ? data : []);
            })
            .catch(() => {
                if (!cancelled) setError(true);
            });
        return () => {
            cancelled = true;
        };
    }, []);

    const laptops = products?.filter((p) => p.category.toLowerCase() === 'laptop') ?? [];
    const pcs = products?.filter((p) => p.category.toLowerCase() === 'pc') ?? [];
    const featured = [...laptops].sort((a, b) => b.price - a.price).slice(0, 4);
    const Arrow = isRTL ? ArrowLeft : ArrowRight;

    const stats = [
        { label: t('statsProducts'), value: products ? String(products.length) : '—', color: 'text-mint' },
        { label: t('laptops'), value: products ? String(laptops.length) : '—', color: 'text-blue' },
        { label: t('pcs'), value: products ? String(pcs.length) : '—', color: 'text-ink' },
    ];

    return (
        <div>
            {/* Hero */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-14 pb-10 text-center">
                <span className="badge bg-mint/10 text-mint border border-mint/25">{t('heroBadge')}</span>
                <h1 className="text-5xl sm:text-7xl font-black tracking-tight mt-6">
                    Hi-sense <span className="text-mint">MG</span>
                </h1>
                <p className="text-lg text-muted max-w-2xl mx-auto mt-5 leading-relaxed">{t('heroDesc')}</p>

                <div className="flex flex-col sm:flex-row gap-3 justify-center mt-8">
                    <Link href="/laptops" className="btn-primary px-7 py-3.5 text-base">
                        <Laptop className="w-5 h-5" />
                        {t('browseLaptops')}
                        <Arrow className="w-4 h-4" />
                    </Link>
                    <Link href="/pcs" className="btn-ghost px-7 py-3.5 text-base">
                        <Cpu className="w-5 h-5 text-blue" />
                        {t('pcParts')}
                    </Link>
                </div>

                {/* Real counts from the catalog — no invented statistics. */}
                <div className="grid grid-cols-3 gap-3 sm:gap-5 max-w-2xl mx-auto mt-12">
                    {stats.map((s) => (
                        <div key={s.label} className="card px-4 py-5">
                            <div className={`text-3xl sm:text-4xl font-extrabold ${s.color}`}>{s.value}</div>
                            <div className="text-xs sm:text-sm text-muted mt-1">{s.label}</div>
                        </div>
                    ))}
                </div>
                {error && <p className="text-sm text-red-400 mt-4">{t('loadError')}</p>}
            </section>

            {/* Categories */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
                <h2 className="text-2xl font-extrabold mb-1">{t('browseCategories')}</h2>
                <p className="text-muted text-sm mb-6">{t('browseCategoriesDesc')}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <Link href="/laptops" className="card card-hover p-7 flex items-start gap-5">
                        <span className="p-3.5 rounded-2xl bg-mint/10 text-mint">
                            <Laptop className="w-8 h-8" />
                        </span>
                        <span>
                            <span className="block text-xl font-bold">
                                {t('laptops')}
                                {products && <span className="text-mint text-base font-semibold"> · {laptops.length}</span>}
                            </span>
                            <span className="block text-sm text-muted mt-1.5 leading-relaxed">{t('laptopBrandList')}</span>
                            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-mint mt-3">
                                {t('shopNow')} <Arrow className="w-4 h-4" />
                            </span>
                        </span>
                    </Link>
                    <Link href="/pcs" className="card card-hover p-7 flex items-start gap-5">
                        <span className="p-3.5 rounded-2xl bg-blue/10 text-blue">
                            <Cpu className="w-8 h-8" />
                        </span>
                        <span>
                            <span className="block text-xl font-bold">
                                {t('pcs')}
                                {products && <span className="text-blue text-base font-semibold"> · {pcs.length}</span>}
                            </span>
                            <span className="block text-sm text-muted mt-1.5 leading-relaxed">{t('pcPartList')}</span>
                            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue mt-3">
                                {t('shopNow')} <Arrow className="w-4 h-4" />
                            </span>
                        </span>
                    </Link>
                </div>
            </section>

            {/* Featured */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
                <div className="flex items-center justify-between mb-6">
                    <h2 className="text-2xl font-extrabold">{t('featured')}</h2>
                    <Link href="/laptops" className="text-sm font-semibold text-mint hover:underline inline-flex items-center gap-1.5">
                        {t('viewAllLaptops')} <Arrow className="w-4 h-4" />
                    </Link>
                </div>
                {products === null && !error ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5" aria-label={t('loading')}>
                        {Array.from({ length: 4 }).map((_, i) => (
                            <div key={i} className="shimmer rounded-2xl aspect-[4/5]" />
                        ))}
                    </div>
                ) : featured.length === 0 ? (
                    <div className="card p-10 text-center text-muted">{t('noProducts')}</div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                        {featured.map((p) => (
                            <ProductCard key={p.id} product={p} />
                        ))}
                    </div>
                )}
            </section>

            {/* Why us + CTA */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-10">
                    {[
                        { title: t('featuresQualityTitle'), desc: t('featuresQualityDesc') },
                        { title: t('featuresPriceTitle'), desc: t('featuresPriceDesc') },
                        { title: t('featuresDailyTitle'), desc: t('featuresDailyDesc') },
                        { title: t('featuresTrustTitle'), desc: t('featuresTrustDesc') },
                    ].map((f) => (
                        <div key={f.title} className="card p-6">
                            <h3 className="font-bold mb-1.5">{f.title}</h3>
                            <p className="text-sm text-muted leading-relaxed">{f.desc}</p>
                        </div>
                    ))}
                </div>

                <div className="card p-8 sm:p-10 text-center">
                    <h2 className="text-2xl sm:text-3xl font-extrabold">{t('ctaTitle')}</h2>
                    <p className="text-muted mt-2">{t('ctaDesc')}</p>
                    <p className="flex items-center justify-center gap-1.5 text-sm text-muted mt-4">
                        <MapPin className="w-4 h-4 text-blue" /> {t('address')}
                    </p>
                    <div className="flex flex-col sm:flex-row gap-3 justify-center mt-6">
                        <a href={STORE_PHONE_TEL} className="btn-primary">
                            <Phone className="w-4 h-4" />
                            <span dir="ltr">{STORE_PHONE_DISPLAY}</span>
                        </a>
                        <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="btn-ghost">
                            <MessageCircle className="w-4 h-4 text-mint" />
                            {t('whatsapp')}
                        </a>
                        <a href={FB_URL} target="_blank" rel="noopener noreferrer" className="btn-ghost">
                            <Facebook className="w-4 h-4 text-blue" />
                            {t('visitFacebook')}
                        </a>
                    </div>
                </div>
            </section>
        </div>
    );
}
