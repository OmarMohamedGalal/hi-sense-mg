"use client";

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ShoppingCart, Trash2, Plus, Minus, MessageCircle, Laptop, Cpu } from 'lucide-react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useLanguage } from '../context/LanguageContext';
import { buildWhatsAppOrderUrl } from '../lib/cart';
import { WHATSAPP_URL, formatPrice } from '../lib/site';
import { getSmartLaptopImage, getSmartPcImage, getStringHash } from '../lib/image-utils';

export default function CartPage() {
    const { user, loading } = useAuth();
    const { items, subtotal, setQty, removeItem, clear } = useCart();
    const { t } = useLanguage();
    const reduceMotion = useReducedMotion();

    if (loading) {
        return (
            <div className="max-w-3xl mx-auto px-4 pt-16 pb-16">
                <div className="shimmer rounded-2xl aspect-[16/9]" aria-label={t('loading')} />
            </div>
        );
    }

    if (!user) {
        return (
            <div className="max-w-md mx-auto px-4 pt-20 pb-16 text-center">
                <div className="card p-8">
                    <span className="inline-flex p-3 rounded-2xl bg-navy/5 text-navy mb-4">
                        <ShoppingCart className="w-7 h-7" />
                    </span>
                    <h1 className="text-2xl font-extrabold mb-2">{t('cart')}</h1>
                    <p className="text-muted text-sm leading-relaxed mb-6">{t('cartLoginPrompt')}</p>
                    <Link href="/login?next=%2Fcart" className="btn-primary w-full">
                        {t('login')}
                    </Link>
                    <p className="text-sm text-muted mt-4">
                        {t('dontHaveAccount')}{' '}
                        <Link href="/register?next=%2Fcart" className="font-bold text-navy hover:underline">
                            {t('createOne')}
                        </Link>
                    </p>
                </div>
            </div>
        );
    }

    const whatsappHref = buildWhatsAppOrderUrl(WHATSAPP_URL, items, {
        username: user.username,
        phone: user.phone,
    });

    return (
        <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-10 pb-16">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
                <h1 className="text-3xl font-extrabold flex items-center gap-2.5">
                    <ShoppingCart className="w-7 h-7 text-navy" />
                    {t('cart')}
                </h1>
                {items.length > 0 && (
                    <button
                        type="button"
                        onClick={clear}
                        className="text-sm font-semibold text-muted hover:text-red-600 transition-colors"
                    >
                        {t('clearCart')}
                    </button>
                )}
            </div>

            {items.length === 0 ? (
                <div className="card p-10 text-center">
                    <span className="inline-flex p-3 rounded-2xl bg-navy/5 text-navy mb-4">
                        <ShoppingCart className="w-7 h-7" />
                    </span>
                    <p className="font-bold mb-1">{t('cartEmpty')}</p>
                    <p className="text-muted text-sm mb-6">{t('cartEmptyDesc')}</p>
                    <div className="flex flex-col sm:flex-row gap-3 justify-center">
                        <Link href="/laptops" className="btn-primary">
                            <Laptop className="w-4 h-4" />
                            {t('browseLaptops')}
                        </Link>
                        <Link href="/pcs" className="btn-ghost">
                            <Cpu className="w-4 h-4" />
                            {t('pcParts')}
                        </Link>
                    </div>
                </div>
            ) : (
                <>
                    <ul className="flex flex-col gap-3">
                        <AnimatePresence initial={false}>
                            {items.map((item) => {
                                const hash = getStringHash(item.model + '-' + item.id);
                                const imageSrc =
                                    item.image && item.image.startsWith('http')
                                        ? item.image
                                        : item.category === 'Laptop'
                                          ? getSmartLaptopImage('', item.model, hash)
                                          : getSmartPcImage(item.model, hash);
                                return (
                                    <motion.li
                                        key={item.id}
                                        layout={!reduceMotion}
                                        initial={reduceMotion ? false : { opacity: 0, y: 14 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={reduceMotion ? { opacity: 0 } : { opacity: 0, x: -24 }}
                                        transition={{ duration: 0.25, ease: 'easeOut' }}
                                        className="card p-4 flex gap-4 items-center"
                                    >
                                        <Link
                                            href={`/product/${item.id}`}
                                            className="relative w-20 h-20 shrink-0 rounded-xl bg-[#f6f5f0] overflow-hidden"
                                        >
                                            <Image
                                                src={imageSrc}
                                                alt={item.model}
                                                fill
                                                sizes="80px"
                                                className="object-contain p-2"
                                            />
                                        </Link>
                                        <div className="flex-grow min-w-0">
                                            <Link href={`/product/${item.id}`} className="font-bold leading-snug hover:text-navy" dir="auto">
                                                {item.model}
                                            </Link>
                                            {item.specs && (
                                                <p className="text-xs text-muted line-clamp-1 mt-0.5" dir="auto">
                                                    {item.specs}
                                                </p>
                                            )}
                                            <div className="flex flex-wrap items-center gap-3 mt-2.5">
                                                <div className="inline-flex items-center border border-line rounded-full overflow-hidden">
                                                    <button
                                                        type="button"
                                                        onClick={() => setQty(item.id, item.qty - 1)}
                                                        aria-label="-"
                                                        className="p-1.5 px-2 text-muted hover:text-navy hover:bg-navy/5 transition-colors"
                                                    >
                                                        <Minus className="w-3.5 h-3.5" />
                                                    </button>
                                                    <span className="px-2 text-sm font-bold min-w-6 text-center">{item.qty}</span>
                                                    <button
                                                        type="button"
                                                        onClick={() => setQty(item.id, item.qty + 1)}
                                                        aria-label="+"
                                                        className="p-1.5 px-2 text-muted hover:text-navy hover:bg-navy/5 transition-colors"
                                                    >
                                                        <Plus className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => removeItem(item.id)}
                                                    aria-label={`${t('removeFromCart')} ${item.model}`}
                                                    className="inline-flex items-center gap-1 text-xs font-semibold text-muted hover:text-red-600 transition-colors"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                    {t('removeFromCart')}
                                                </button>
                                            </div>
                                        </div>
                                        <div className="text-end shrink-0">
                                            <div className="font-extrabold text-navy">
                                                {formatPrice(item.price * item.qty)}{' '}
                                                <span className="text-xs font-semibold text-muted">{t('egp')}</span>
                                            </div>
                                            {item.qty > 1 && (
                                                <div className="text-xs text-muted mt-0.5">
                                                    {formatPrice(item.price)} × {item.qty}
                                                </div>
                                            )}
                                        </div>
                                    </motion.li>
                                );
                            })}
                        </AnimatePresence>
                    </ul>

                    <div className="card p-5 mt-6">
                        <div className="flex items-center justify-between mb-4">
                            <span className="font-bold">{t('subtotal')}</span>
                            <span className="text-2xl font-extrabold text-navy">
                                {formatPrice(subtotal)}{' '}
                                <span className="text-sm font-semibold text-muted">{t('egp')}</span>
                            </span>
                        </div>
                        <a
                            href={whatsappHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center justify-center gap-2 w-full py-4 rounded-full bg-[#25D366] hover:bg-[#1eb85a] text-white text-base font-extrabold shadow-sm active:scale-[0.98] transition"
                        >
                            <MessageCircle className="w-5 h-5" />
                            {t('checkoutWhatsApp')}
                        </a>
                        <p className="text-xs text-muted text-center mt-3 leading-relaxed">
                            {t('checkoutWhatsAppNote')}
                        </p>
                    </div>
                </>
            )}
        </div>
    );
}
