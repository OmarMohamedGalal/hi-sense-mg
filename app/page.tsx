"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion, useReducedMotion } from 'framer-motion';
import { Laptop, Cpu, ArrowLeft, ArrowRight, Phone, MessageCircle, Facebook, MapPin, ShieldCheck, RefreshCw, Star, Wallet } from 'lucide-react';
import { useLanguage } from './context/LanguageContext';
import ProductCard from './components/ProductCard';
import { FB_URL, STORE_PHONE_DISPLAY, STORE_PHONE_TEL, WHATSAPP_URL } from './lib/site';
import type { StoreProduct } from './lib/types';

export default function Home() {
    const { t, isRTL } = useLanguage();
    const reduceMotion = useReducedMotion();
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

    const fadeUp = (delay = 0) => ({
        initial: reduceMotion ? false : { opacity: 0, y: 22 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true, margin: '-60px' },
        transition: { duration: 0.55, delay, ease: 'easeOut' as const },
    });

    const stats = [
        { label: t('statsProducts'), value: products ? String(products.length) : '—' },
        { label: t('laptops'), value: products ? String(laptops.length) : '—' },
        { label: t('pcs'), value: products ? String(pcs.length) : '—' },
    ];

    const features = [
        { icon: ShieldCheck, title: t('featuresQualityTitle'), desc: t('featuresQualityDesc') },
        { icon: Wallet, title: t('featuresPriceTitle'), desc: t('featuresPriceDesc') },
        { icon: RefreshCw, title: t('featuresDailyTitle'), desc: t('featuresDailyDesc') },
        { icon: Star, title: t('featuresTrustTitle'), desc: t('featuresTrustDesc') },
    ];

    return (
        <div>
            {/* Hero */}
            <section className="relative overflow-hidden">
                <div aria-hidden className="pointer-events-none absolute inset-0">
                    <div className="absolute -top-32 start-[8%] w-96 h-96 rounded-full bg-[#e3e9fb] blur-3xl opacity-70" />
                    <div className="absolute top-40 end-[4%] w-80 h-80 rounded-full bg-[#f3ead9] blur-3xl opacity-60" />
                </div>
                <div className="relative max-w-7xl mx-auto px-4 sm:px-6 pt-14 pb-14 text-center">
                    <motion.div {...fadeUp(0)} className="flex justify-center">
                        <Image src="/logo.png" alt="Hi-sense MG" width={1016} height={366} priority className="h-24 sm:h-32 w-auto" />
                    </motion.div>
                    <motion.div {...fadeUp(0.08)}>
                        <span className="badge bg-white text-navy border border-line shadow-sm mt-7">{t('heroBadge')}</span>
                    </motion.div>
                    <motion.h1 {...fadeUp(0.14)} className="text-4xl sm:text-6xl font-black tracking-tight leading-tight mt-5 text-ink">
                        {isRTL ? 'لابتوبك الجاي، بسعر أذكى' : 'Your next laptop, at a smarter price'}
                    </motion.h1>
                    <motion.p {...fadeUp(0.2)} className="text-lg text-muted max-w-2xl mx-auto mt-5 leading-relaxed">
                        {t('heroDesc')}
                    </motion.p>

                    <motion.div {...fadeUp(0.26)} className="flex flex-col sm:flex-row gap-3 justify-center mt-8">
                        <Link href="/laptops" className="btn-primary px-8 py-3.5 text-base">
                            <Laptop className="w-5 h-5" />
                            {t('browseLaptops')}
                            <Arrow className="w-4 h-4" />
                        </Link>
                        <Link href="/pcs" className="btn-ghost px-8 py-3.5 text-base">
                            <Cpu className="w-5 h-5 text-blue" />
                            {t('pcParts')}
                        </Link>
                    </motion.div>

                    {/* Real counts from the catalog — no invented statistics. */}
                    <motion.div {...fadeUp(0.34)} className="grid grid-cols-3 gap-3 sm:gap-5 max-w-2xl mx-auto mt-12">
                        {stats.map((s) => (
                            <div key={s.label} className="card px-4 py-5">
                                <div className="text-3xl sm:text-4xl font-extrabold text-navy">{s.value}</div>
                                <div className="text-xs sm:text-sm text-muted mt-1">{s.label}</div>
                            </div>
                        ))}
                    </motion.div>
                    {error && <p className="text-sm text-red-600 mt-4">{t('loadError')}</p>}
                </div>
            </section>

            {/* Categories */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
                <motion.div {...fadeUp(0)}>
                    <h2 className="text-2xl sm:text-3xl font-extrabold mb-1">{t('browseCategories')}</h2>
                    <p className="text-muted text-sm mb-6">{t('browseCategoriesDesc')}</p>
                </motion.div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    {[
                        { href: '/laptops', icon: Laptop, title: t('laptops'), count: laptops.length, desc: t('laptopBrandList'), img: '/images/laptops/Dell.png' },
                        { href: '/pcs', icon: Cpu, title: t('pcs'), count: pcs.length, desc: t('pcPartList'), img: '/images/pc/SSD 500 GB Lexar.png' },
                    ].map((c, i) => (
                        <motion.div key={c.href} {...fadeUp(i * 0.1)}>
                            <Link href={c.href} className="card card-hover p-6 sm:p-7 flex items-center gap-5 group h-full">
                                <span className="relative w-24 h-24 sm:w-28 sm:h-28 shrink-0 rounded-2xl bg-[#f6f5f0] overflow-hidden">
                                    <Image src={c.img} alt="" fill sizes="112px" className="object-contain p-3 group-hover:scale-110 transition-transform duration-500" />
                                </span>
                                <span>
                                    <span className="flex items-center gap-2 text-xl font-bold">
                                        <c.icon className="w-5 h-5 text-navy" />
                                        {c.title}
                                        {products && <span className="badge bg-navy/5 text-navy">{c.count}</span>}
                                    </span>
                                    <span className="block text-sm text-muted mt-1.5 leading-relaxed">{c.desc}</span>
                                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy mt-3 group-hover:gap-2.5 transition-all">
                                        {t('shopNow')} <Arrow className="w-4 h-4" />
                                    </span>
                                </span>
                            </Link>
                        </motion.div>
                    ))}
                </div>
            </section>

            {/* Featured */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
                <motion.div {...fadeUp(0)} className="flex items-center justify-between mb-6">
                    <h2 className="text-2xl sm:text-3xl font-extrabold">{t('featured')}</h2>
                    <Link href="/laptops" className="text-sm font-semibold text-navy hover:underline inline-flex items-center gap-1.5">
                        {t('viewAllLaptops')} <Arrow className="w-4 h-4" />
                    </Link>
                </motion.div>
                {products === null && !error ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5" aria-label={t('loading')}>
                        {Array.from({ length: 4 }).map((_, i) => (
                            <div key={i} className="shimmer rounded-3xl aspect-[4/5]" />
                        ))}
                    </div>
                ) : featured.length === 0 ? (
                    <div className="card p-10 text-center text-muted">{t('noProducts')}</div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                        {featured.map((p, i) => (
                            <motion.div key={p.id} {...fadeUp(i * 0.08)} className="h-full [&>article]:h-full">
                                <ProductCard product={p} />
                            </motion.div>
                        ))}
                    </div>
                )}
            </section>

            {/* Why us */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                    {features.map((f, i) => (
                        <motion.div key={f.title} {...fadeUp(i * 0.08)} className="card card-hover p-6">
                            <span className="inline-flex p-3 rounded-2xl bg-navy/5 text-navy mb-4">
                                <f.icon className="w-6 h-6" />
                            </span>
                            <h3 className="font-bold mb-1.5">{f.title}</h3>
                            <p className="text-sm text-muted leading-relaxed">{f.desc}</p>
                        </motion.div>
                    ))}
                </div>
            </section>

            {/* CTA */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 pb-4">
                <motion.div {...fadeUp(0)} className="relative overflow-hidden rounded-[2rem] bg-navy text-white p-8 sm:p-12 text-center shadow-lift">
                    <div aria-hidden className="pointer-events-none absolute -top-24 end-10 w-72 h-72 rounded-full bg-white/10 blur-3xl" />
                    <div className="relative">
                        <Image src="/logo-white.png" alt="Hi-sense MG" width={1016} height={366} className="h-16 w-auto mx-auto mb-6" />
                        <h2 className="text-2xl sm:text-3xl font-extrabold">{t('ctaTitle')}</h2>
                        <p className="text-white/70 mt-2">{t('ctaDesc')}</p>
                        <p className="flex items-center justify-center gap-1.5 text-sm text-white/70 mt-4">
                            <MapPin className="w-4 h-4" /> {t('address')}
                        </p>
                        <div className="flex flex-col sm:flex-row gap-3 justify-center mt-7">
                            <a href={STORE_PHONE_TEL} className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-white text-navy font-bold hover:-translate-y-0.5 active:scale-[0.98] transition">
                                <Phone className="w-4 h-4" />
                                <span dir="ltr">{STORE_PHONE_DISPLAY}</span>
                            </a>
                            <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full border border-white/30 text-white font-semibold hover:bg-white/10 active:scale-[0.98] transition">
                                <MessageCircle className="w-4 h-4" />
                                {t('whatsapp')}
                            </a>
                            <a href={FB_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full border border-white/30 text-white font-semibold hover:bg-white/10 active:scale-[0.98] transition">
                                <Facebook className="w-4 h-4" />
                                {t('visitFacebook')}
                            </a>
                        </div>
                    </div>
                </motion.div>
            </section>
        </div>
    );
}
