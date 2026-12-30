"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { Menu, X, Globe, LogOut, LayoutDashboard, Facebook, ShoppingCart } from 'lucide-react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { FB_URL } from '../lib/site';

export default function Navbar() {
    const { t, language, setLanguage } = useLanguage();
    const { user, isAdmin, logout } = useAuth();
    const { count: cartCount } = useCart();
    const reduceMotion = useReducedMotion();
    const pathname = usePathname();
    const [open, setOpen] = useState(false);

    const links = [
        { href: '/', label: t('home') },
        { href: '/laptops', label: t('laptops') },
        { href: '/pcs', label: t('pcs') },
        { href: '/contact', label: t('contact') },
    ];

    const linkClass = (href: string) =>
        `px-3.5 py-2 rounded-full text-sm font-medium transition-colors ${
            pathname === href ? 'text-white bg-navy' : 'text-muted hover:text-ink hover:bg-navy/5'
        }`;

    return (
        <header className="fixed top-0 inset-x-0 z-50 h-[72px] bg-bg/85 backdrop-blur-xl border-b border-line">
            <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3">
                <Link href="/" className="flex items-center shrink-0" aria-label="Hi-sense MG">
                    <Image src="/logo.png" alt="Hi-sense MG" width={1016} height={366} priority className="h-10 w-auto" />
                </Link>

                <nav className="hidden md:flex items-center gap-1" aria-label="Main">
                    {links.map((l) => (
                        <Link key={l.href} href={l.href} className={linkClass(l.href)}>
                            {l.label}
                        </Link>
                    ))}
                </nav>

                <div className="flex items-center gap-1.5">
                    <a
                        href={FB_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={t('visitFacebook')}
                        className="p-2 rounded-lg text-muted hover:text-blue hover:bg-navy/5 transition-colors"
                    >
                        <Facebook className="w-5 h-5" />
                    </a>
                    <button
                        type="button"
                        onClick={() => setLanguage(language === 'ar' ? 'en' : 'ar')}
                        aria-label="Switch language / تغيير اللغة"
                        className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-sm font-semibold text-muted hover:text-ink hover:bg-navy/5 transition-colors"
                    >
                        <Globe className="w-4 h-4" />
                        {language === 'ar' ? 'EN' : 'عربي'}
                    </button>

                    {user ? (
                        <>
                            <Link
                                href="/cart"
                                aria-label={t('cart')}
                                className="relative p-2 rounded-lg text-muted hover:text-navy hover:bg-navy/5 transition-colors"
                            >
                                <ShoppingCart className="w-5 h-5" />
                                <AnimatePresence>
                                    {cartCount > 0 && (
                                        <motion.span
                                            key={cartCount}
                                            initial={reduceMotion ? false : { scale: 0.4, opacity: 0 }}
                                            animate={{ scale: 1, opacity: 1 }}
                                            exit={{ scale: 0.4, opacity: 0 }}
                                            transition={{ type: 'spring', stiffness: 500, damping: 22 }}
                                            className="absolute -top-0.5 -end-0.5 min-w-5 h-5 px-1 rounded-full bg-[#25D366] text-white text-[11px] font-extrabold flex items-center justify-center"
                                        >
                                            {cartCount}
                                        </motion.span>
                                    )}
                                </AnimatePresence>
                            </Link>
                            {isAdmin && (
                                <Link
                                    href="/admin"
                                    className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-sm font-semibold text-navy bg-navy/5 hover:bg-navy/10 transition-colors"
                                >
                                    <LayoutDashboard className="w-4 h-4" />
                                    {t('admin')}
                                </Link>
                            )}
                            <button
                                type="button"
                                onClick={logout}
                                aria-label={t('logout')}
                                className="p-2 rounded-lg text-muted hover:text-red-600 hover:bg-navy/5 transition-colors"
                            >
                                <LogOut className="w-5 h-5" />
                            </button>
                        </>
                    ) : (
                        <>
                            <Link
                                href="/register"
                                className="hidden sm:inline-flex px-3.5 py-2 rounded-full text-sm font-semibold text-navy hover:bg-navy/5 transition-colors"
                            >
                                {t('register')}
                            </Link>
                            <Link
                                href="/login"
                                className="px-5 py-2.5 rounded-full text-sm font-bold bg-navy text-white hover:bg-navy-soft active:scale-[0.97] transition"
                            >
                                {t('login')}
                            </Link>
                        </>
                    )}

                    <button
                        type="button"
                        onClick={() => setOpen((v) => !v)}
                        aria-label="Menu"
                        aria-expanded={open}
                        className="md:hidden p-2 rounded-lg text-muted hover:text-ink hover:bg-navy/5"
                    >
                        {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                    </button>
                </div>
            </div>

            {open && (
                <nav className="md:hidden bg-bg/95 backdrop-blur-md border-b border-line px-4 py-3 flex flex-col gap-1" aria-label="Mobile">
                    {links.map((l) => (
                        <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className={linkClass(l.href)}>
                            {l.label}
                        </Link>
                    ))}
                    {user && (
                        <Link href="/cart" onClick={() => setOpen(false)} className={linkClass('/cart')}>
                            {t('cart')}{cartCount > 0 ? ` (${cartCount})` : ''}
                        </Link>
                    )}
                    {isAdmin && (
                        <Link href="/admin" onClick={() => setOpen(false)} className={linkClass('/admin')}>
                            {t('adminPanel')}
                        </Link>
                    )}
                    {!user && (
                        <Link href="/register" onClick={() => setOpen(false)} className={linkClass('/register')}>
                            {t('register')}
                        </Link>
                    )}
                </nav>
            )}
        </header>
    );
}
