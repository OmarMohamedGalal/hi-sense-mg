"use client";

import React, { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { cartCount, cartSubtotal, type CartItem } from '../lib/cart';
import type { StoreProduct } from '../lib/types';

interface CartContextType {
    items: CartItem[];
    count: number;
    subtotal: number;
    addItem: (product: StoreProduct) => void;
    removeItem: (id: string) => void;
    setQty: (id: string, qty: number) => void;
    clear: () => void;
    isInCart: (id: string) => boolean;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

function storageKey(userKey: string): string {
    return `hisense-cart:${userKey}`;
}

function loadCart(userKey: string): CartItem[] {
    try {
        const raw = localStorage.getItem(storageKey(userKey));
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return parsed.filter(
            (i): i is CartItem =>
                i && typeof i.id === 'string' && typeof i.model === 'string' &&
                typeof i.price === 'number' && typeof i.qty === 'number' && i.qty > 0
        );
    } catch {
        return [];
    }
}

/**
 * Cart is per-user: stored in localStorage under the logged-in user's
 * email/id, hidden on logout, and restored on the next login.
 */
export function CartProvider({ children }: { children: React.ReactNode }) {
    const { user } = useAuth();
    const userKey = user ? (user.email || String(user.id)).toLowerCase() : null;
    const [items, setItems] = useState<CartItem[]>([]);
    const [loadedFor, setLoadedFor] = useState<string | null>(null);

    // Load (or clear) whenever the logged-in user changes, adjusting state
    // during render (React's recommended pattern for prop-derived resets).
    if (loadedFor !== userKey) {
        setLoadedFor(userKey);
        setItems(userKey ? loadCart(userKey) : []);
    }

    // Persist on every change for the current user.
    useEffect(() => {
        if (!userKey || loadedFor !== userKey) return;
        try {
            localStorage.setItem(storageKey(userKey), JSON.stringify(items));
        } catch {
            // Storage full/blocked: cart still works for this session.
        }
    }, [items, userKey, loadedFor]);

    const addItem = useCallback((product: StoreProduct) => {
        setItems((prev) => {
            const existing = prev.find((i) => i.id === product.id);
            if (existing) {
                return prev.map((i) => (i.id === product.id ? { ...i, qty: i.qty + 1 } : i));
            }
            return [
                ...prev,
                {
                    id: product.id,
                    model: product.model,
                    specs: product.specs,
                    price: Number(product.price),
                    image: product.image ?? null,
                    category: product.category,
                    qty: 1,
                },
            ];
        });
    }, []);

    const removeItem = useCallback((id: string) => {
        setItems((prev) => prev.filter((i) => i.id !== id));
    }, []);

    const setQty = useCallback((id: string, qty: number) => {
        setItems((prev) =>
            qty <= 0
                ? prev.filter((i) => i.id !== id)
                : prev.map((i) => (i.id === id ? { ...i, qty: Math.min(qty, 99) } : i))
        );
    }, []);

    const clear = useCallback(() => setItems([]), []);

    const value = useMemo<CartContextType>(
        () => ({
            items,
            count: cartCount(items),
            subtotal: cartSubtotal(items),
            addItem,
            removeItem,
            setQty,
            clear,
            isInCart: (id: string) => items.some((i) => i.id === id),
        }),
        [items, addItem, removeItem, setQty, clear]
    );

    return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
    const context = useContext(CartContext);
    if (context === undefined) {
        throw new Error('useCart must be used within a CartProvider');
    }
    return context;
}
