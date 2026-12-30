"use client";

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Pencil, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import type { StoreProduct } from '../lib/types';

interface AddDeviceModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: (message: string) => void;
    onError: (message: string) => void;
    productToEdit?: StoreProduct | null;
}

const PC_SECTIONS = [
    'HDD & SSD',
    'Monitors',
    'Mice & Keyboards',
    'RAM',
    'Graphics Cards',
    'Desktop PCs',
    'Accessories',
];

export default function AddDeviceModal({ isOpen, onClose, onSuccess, onError, productToEdit }: AddDeviceModalProps) {
    const { t } = useLanguage();
    const [brand, setBrand] = useState('');
    const [model, setModel] = useState('');
    const [specs, setSpecs] = useState('');
    const [price, setPrice] = useState('');
    const [category, setCategory] = useState('Laptop');
    const [section, setSection] = useState('');
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (!isOpen) return;
        if (productToEdit) {
            setBrand(productToEdit.brand);
            setModel(productToEdit.model);
            setSpecs(productToEdit.specs);
            setPrice(String(productToEdit.price));
            setCategory(productToEdit.category);
            setSection(productToEdit.section || '');
        } else {
            setBrand('');
            setModel('');
            setSpecs('');
            setPrice('');
            setCategory('Laptop');
            setSection('');
        }
    }, [productToEdit, isOpen]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!brand || !model || !specs || !price) return;
        if (category === 'PC' && !section) return;
        setLoading(true);
        try {
            const url = productToEdit ? `/api/products/${productToEdit.id}` : '/api/products';
            const res = await fetch(url, {
                method: productToEdit ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    brand,
                    model,
                    specs,
                    price: Number(price),
                    category,
                    section: category === 'PC' ? section : undefined,
                }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                const details = data.details ? Object.values(data.details).join(' · ') : '';
                onError(details || data.error || 'Failed to save device.');
            } else {
                onSuccess(productToEdit ? `"${model}" updated` : `"${model}" added`);
                onClose();
            }
        } catch {
            onError('Connection error. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const labelClass = 'block text-sm font-medium text-muted mb-1.5';

    return (
        <AnimatePresence>
            {isOpen && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-navy/40 backdrop-blur-sm"
                    onClick={onClose}
                >
                    <motion.div
                        initial={{ scale: 0.96, opacity: 0, y: 12 }}
                        animate={{ scale: 1, opacity: 1, y: 0 }}
                        exit={{ scale: 0.96, opacity: 0, y: 12 }}
                        role="dialog"
                        aria-modal="true"
                        aria-label={productToEdit ? t('editDevice') : t('addNewDevice')}
                        className="card w-full max-w-md max-h-[90vh] overflow-y-auto"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="px-6 py-5 border-b border-line flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <span className="p-2 bg-mint/10 rounded-lg text-mint">
                                    {productToEdit ? <Pencil className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
                                </span>
                                <div>
                                    <h2 className="font-bold">{productToEdit ? t('editDevice') : t('addNewDevice')}</h2>
                                    <p className="text-xs text-muted">
                                        {productToEdit ? t('modifyDetails') : t('fillDetails')}
                                    </p>
                                </div>
                            </div>
                            <button type="button" onClick={onClose} aria-label={t('cancel')} className="p-1.5 text-muted hover:text-ink">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label htmlFor="adm-category" className={labelClass}>{t('categoryLabel')}</label>
                                    <select id="adm-category" value={category} onChange={(e) => setCategory(e.target.value)} className="input-base">
                                        <option value="Laptop">Laptop</option>
                                        <option value="PC">PC</option>
                                    </select>
                                </div>
                                <div>
                                    <label htmlFor="adm-brand" className={labelClass}>{t('brandLabel')}</label>
                                    <input id="adm-brand" value={brand} onChange={(e) => setBrand(e.target.value)} required maxLength={60} className="input-base" placeholder="HP / Dell / Lenovo" />
                                </div>
                            </div>

                            {category === 'PC' && (
                                <div>
                                    <label htmlFor="adm-section" className={labelClass}>{t('sectionLabel')}</label>
                                    <select id="adm-section" value={section} onChange={(e) => setSection(e.target.value)} required className="input-base">
                                        <option value="">—</option>
                                        {PC_SECTIONS.map((s) => (
                                            <option key={s} value={s}>{s}</option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            <div>
                                <label htmlFor="adm-model" className={labelClass}>{t('modelLabel')}</label>
                                <input id="adm-model" value={model} onChange={(e) => setModel(e.target.value)} required maxLength={200} className="input-base" dir="auto" />
                            </div>
                            <div>
                                <label htmlFor="adm-specs" className={labelClass}>{t('specsLabel')}</label>
                                <textarea id="adm-specs" value={specs} onChange={(e) => setSpecs(e.target.value)} required maxLength={500} rows={3} className="input-base" dir="auto" />
                            </div>
                            <div>
                                <label htmlFor="adm-price" className={labelClass}>{t('priceLabel')}</label>
                                <input
                                    id="adm-price"
                                    type="number"
                                    inputMode="numeric"
                                    min={1}
                                    max={10000000}
                                    value={price}
                                    onChange={(e) => setPrice(e.target.value)}
                                    required
                                    className="input-base"
                                    placeholder="15000"
                                />
                            </div>

                            <div className="flex gap-3 pt-1">
                                <button type="button" onClick={onClose} className="btn-ghost flex-1">
                                    {t('cancel')}
                                </button>
                                <button type="submit" disabled={loading} className="btn-primary flex-1">
                                    {loading ? t('saving') : t('saveChanges')}
                                </button>
                            </div>
                        </form>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
