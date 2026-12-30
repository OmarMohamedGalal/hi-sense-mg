"use client";

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import ProductCard from './ProductCard';
import AddDeviceModal from './AddDeviceModal';
import Toast from './Toast';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { Search, Plus, Trash2, AlertTriangle, X } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import type { StoreProduct } from '../lib/types';
import { classifyPcSubcategory, PC_DISPLAY_ORDER, comparePcProducts } from '../lib/pc-subcategories';

// Each PC product belongs to exactly ONE subcategory (see
// app/lib/pc-subcategories.ts) — complete desktop cases never leak into
// graphics/storage just because their specs mention VGA or 500GB.
// Chips in Omar's display order: desktops first, then graphics, RAM,
// monitors, storage, mice/keyboards, accessories.
const PC_SUBCATEGORIES: { id: string }[] = [{ id: 'all' }, ...PC_DISPLAY_ORDER.map((id) => ({ id }))];

type SortMode = 'default' | 'price-asc' | 'price-desc';

export default function CatalogGrid({
    title,
    category,
    showSubcategories = false,
}: {
    title: string;
    category: 'Laptop' | 'PC';
    showSubcategories?: boolean;
}) {
    const { t } = useLanguage();
    const reduceMotion = useReducedMotion();
    const { isAdmin } = useAuth();
    const [products, setProducts] = useState<StoreProduct[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const [selectedSubcategory, setSelectedSubcategory] = useState('all');
    const [selectedBrand, setSelectedBrand] = useState('All');
    const [searchQuery, setSearchQuery] = useState('');
    const [sort, setSort] = useState<SortMode>('default');
    const [showAddModal, setShowAddModal] = useState(false);
    const [productToEdit, setProductToEdit] = useState<StoreProduct | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<StoreProduct | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [toast, setToast] = useState<{ visible: boolean; message: string; type: 'success' | 'error' }>({
        visible: false,
        message: '',
        type: 'success',
    });

    const showToast = (message: string, type: 'success' | 'error') =>
        setToast({ visible: true, message, type });

    const fetchProducts = useCallback(async () => {
        setLoading(true);
        setError(false);
        try {
            const res = await fetch(`/api/products?category=${category}`);
            if (!res.ok) throw new Error('fetch failed');
            const data = await res.json();
            setProducts(Array.isArray(data) ? data : []);
        } catch {
            setError(true);
        } finally {
            setLoading(false);
        }
    }, [category]);

    useEffect(() => {
        fetchProducts();
    }, [fetchProducts]);

    const subcategoryCounts = useMemo(() => {
        const counts: Record<string, number> = { all: products.length };
        for (const p of products) {
            const sub = classifyPcSubcategory(p);
            counts[sub] = (counts[sub] ?? 0) + 1;
        }
        return counts;
    }, [products]);

    const subcategoryFiltered = useMemo(() => {
        if (!showSubcategories || selectedSubcategory === 'all') return products;
        return products.filter((p) => classifyPcSubcategory(p) === selectedSubcategory);
    }, [products, selectedSubcategory, showSubcategories]);

    const brands = useMemo(() => {
        const set = new Set(subcategoryFiltered.map((p) => p.brand).filter(Boolean));
        return ['All', ...Array.from(set).sort()];
    }, [subcategoryFiltered]);

    const filtered = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        const list = subcategoryFiltered.filter((p) => {
            const matchesBrand = selectedBrand === 'All' || p.brand === selectedBrand;
            const matchesSearch =
                !q || p.model.toLowerCase().includes(q) || p.specs.toLowerCase().includes(q);
            return matchesBrand && matchesSearch;
        });
        if (sort === 'price-asc') return [...list].sort((a, b) => a.price - b.price);
        if (sort === 'price-desc') return [...list].sort((a, b) => b.price - a.price);
        // Default: PC grouped desktops -> graphics -> RAM -> monitors ->
        // storage -> mice/keyboards -> accessories, priciest first inside
        // each group; laptops priciest first.
        if (category === 'PC') return [...list].sort(comparePcProducts);
        return [...list].sort((a, b) => b.price - a.price || a.model.localeCompare(b.model));
    }, [subcategoryFiltered, selectedBrand, searchQuery, sort, category]);

    const handleDeleteConfirm = async () => {
        if (!deleteTarget) return;
        setDeleting(true);
        try {
            const res = await fetch(`/api/products/${deleteTarget.id}`, { method: 'DELETE' });
            if (!res.ok) throw new Error('delete failed');
            showToast(`"${deleteTarget.model}" deleted`, 'success');
            setDeleteTarget(null);
            fetchProducts();
        } catch {
            showToast('Failed to delete product', 'error');
        } finally {
            setDeleting(false);
        }
    };

    const chipClass = (active: boolean) =>
        `px-3.5 py-1.5 rounded-full text-sm font-medium border transition-colors ${
            active
                ? 'bg-navy text-white border-navy shadow-sm'
                : 'border-line text-muted hover:text-ink hover:border-navy/30'
        }`;

    return (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-8">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
                <div>
                    <h1 className="text-3xl font-extrabold">{title}</h1>
                    {!loading && !error && (
                        <p className="text-sm text-muted mt-1">
                            {filtered.length} {t('results')}
                        </p>
                    )}
                </div>
                {isAdmin && (
                    <button type="button" onClick={() => { setProductToEdit(null); setShowAddModal(true); }} className="btn-primary">
                        <Plus className="w-4 h-4" />
                        {t('addDevice')}
                    </button>
                )}
            </div>

            <div className="flex flex-col lg:flex-row gap-3 mb-5">
                <label className="relative flex-grow">
                    <Search className="w-4 h-4 absolute start-3.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
                    <input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={t('searchPlaceholder')}
                        aria-label={t('searchPlaceholder')}
                        className="input-base ps-10"
                    />
                </label>
                <select
                    value={sort}
                    onChange={(e) => setSort(e.target.value as SortMode)}
                    aria-label="Sort"
                    className="input-base lg:w-56"
                >
                    <option value="default">{t('sortDefault')}</option>
                    <option value="price-asc">{t('sortPriceAsc')}</option>
                    <option value="price-desc">{t('sortPriceDesc')}</option>
                </select>
            </div>

            {showSubcategories && (
                <div className="flex flex-wrap gap-2 mb-4">
                    {PC_SUBCATEGORIES.map((sub) => (
                        <button
                            key={sub.id}
                            type="button"
                            onClick={() => setSelectedSubcategory(sub.id)}
                            className={chipClass(selectedSubcategory === sub.id)}
                        >
                            {sub.id === 'all' ? t('all') : t(sub.id)}
                            {!loading && (
                                <span className={`ms-1.5 text-xs font-bold ${selectedSubcategory === sub.id ? 'text-white/80' : 'text-muted'}`}>
                                    {subcategoryCounts[sub.id] ?? 0}
                                </span>
                            )}
                        </button>
                    ))}
                </div>
            )}

            {brands.length > 2 && (
                <div className="flex flex-wrap gap-2 mb-6">
                    {brands.map((brand) => (
                        <button
                            key={brand}
                            type="button"
                            onClick={() => setSelectedBrand(brand)}
                            className={chipClass(selectedBrand === brand)}
                        >
                            {brand === 'All' ? t('all') : brand}
                        </button>
                    ))}
                </div>
            )}

            {loading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5" aria-label={t('loading')}>
                    {Array.from({ length: 8 }).map((_, i) => (
                        <div key={i} className="shimmer rounded-2xl aspect-[4/5]" />
                    ))}
                </div>
            ) : error ? (
                <div className="card p-10 text-center">
                    <p className="text-muted mb-4">{t('loadError')}</p>
                    <button type="button" onClick={fetchProducts} className="btn-ghost">
                        {t('retry')}
                    </button>
                </div>
            ) : filtered.length === 0 ? (
                <div className="card p-10 text-center text-muted">{t('noProducts')}</div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                    {filtered.map((product, i) => (
                        <motion.div
                            key={product.id}
                            initial={reduceMotion ? false : { opacity: 0, y: 18 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true, margin: '-40px' }}
                            transition={{ duration: 0.4, delay: Math.min(i % 8, 7) * 0.05, ease: 'easeOut' }}
                            className="h-full [&>article]:h-full"
                        >
                            <ProductCard
                                product={product}
                                onEditClick={isAdmin ? (p) => { setProductToEdit(p); setShowAddModal(true); } : undefined}
                                onDeleteClick={isAdmin ? setDeleteTarget : undefined}
                            />
                        </motion.div>
                    ))}
                </div>
            )}

            <AddDeviceModal
                isOpen={showAddModal}
                onClose={() => setShowAddModal(false)}
                onSuccess={(msg) => { showToast(msg, 'success'); fetchProducts(); }}
                onError={(msg) => showToast(msg, 'error')}
                productToEdit={productToEdit}
            />

            {deleteTarget && (
                <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-navy/40 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={t('confirmDelete')}>
                    <div className="card w-full max-w-sm p-6">
                        <div className="flex items-start justify-between mb-4">
                            <div className="p-2.5 bg-red-500/10 rounded-xl">
                                <AlertTriangle className="w-5 h-5 text-red-600" />
                            </div>
                            <button type="button" onClick={() => setDeleteTarget(null)} aria-label={t('cancel')} className="p-1.5 text-muted hover:text-ink">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <h2 className="font-bold text-lg mb-1">{t('confirmDelete')}</h2>
                        <p className="text-sm text-muted mb-6">
                            {t('confirmDeleteMsg')} <span className="text-ink font-medium">{deleteTarget.model}</span>?{' '}
                            {t('actionCannotBeUndone')}
                        </p>
                        <div className="flex gap-3">
                            <button type="button" onClick={() => setDeleteTarget(null)} className="btn-ghost flex-1">
                                {t('cancel')}
                            </button>
                            <button
                                type="button"
                                onClick={handleDeleteConfirm}
                                disabled={deleting}
                                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-red-500 text-white text-sm font-bold hover:bg-red-600 disabled:opacity-40 transition-colors"
                            >
                                <Trash2 className="w-4 h-4" />
                                {t('delete')}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <Toast
                message={toast.message}
                type={toast.type}
                visible={toast.visible}
                onClose={() => setToast((prev) => ({ ...prev, visible: false }))}
            />
        </div>
    );
}
