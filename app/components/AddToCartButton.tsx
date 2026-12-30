"use client";

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ShoppingCart, Check, LogIn } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useLanguage } from '../context/LanguageContext';
import Toast from './Toast';
import type { StoreProduct } from '../lib/types';

/**
 * Logged-in users (normal or admin) get "Add to cart".
 * Guests get a subtle "Log in to buy" that returns them here after login.
 */
export default function AddToCartButton({
    product,
    className = '',
    large = false,
}: {
    product: StoreProduct;
    className?: string;
    large?: boolean;
}) {
    const { user, loading } = useAuth();
    const { addItem, isInCart } = useCart();
    const { t } = useLanguage();
    const pathname = usePathname();
    const reduceMotion = useReducedMotion();
    const [justAdded, setJustAdded] = useState(false);
    const [toast, setToast] = useState(false);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => () => {
        if (timer.current) clearTimeout(timer.current);
    }, []);

    const sizeClass = large ? 'px-6 py-3.5 text-base' : 'px-4 py-2 text-sm';

    if (!loading && !user) {
        const next = encodeURIComponent(pathname || '/');
        return (
            <Link
                href={`/login?next=${next}`}
                className={`inline-flex items-center justify-center gap-1.5 rounded-full border border-line font-semibold text-muted hover:text-navy hover:border-navy/40 active:scale-[0.97] transition ${sizeClass} ${className}`}
            >
                <LogIn className="w-4 h-4" />
                {t('loginToBuy')}
            </Link>
        );
    }

    const inCart = isInCart(product.id);

    const handleAdd = () => {
        addItem(product);
        setJustAdded(true);
        setToast(true);
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => setJustAdded(false), 2000);
    };

    return (
        <>
            <motion.button
                type="button"
                onClick={handleAdd}
                whileTap={reduceMotion ? undefined : { scale: 0.96 }}
                aria-label={`${t('addToCart')} ${product.model}`}
                className={`inline-flex items-center justify-center gap-1.5 rounded-full font-bold text-white shadow-sm active:scale-[0.97] transition-colors ${sizeClass} ${
                    justAdded ? 'bg-green-600' : 'bg-navy hover:bg-navy-soft'
                } ${className}`}
            >
                {justAdded ? <Check className="w-4 h-4" /> : <ShoppingCart className="w-4 h-4" />}
                {justAdded ? t('addedToCart') : inCart ? t('addAnother') : t('addToCart')}
            </motion.button>
            <Toast
                message={t('addedToCart')}
                type="success"
                visible={toast}
                onClose={() => setToast(false)}
            />
        </>
    );
}
