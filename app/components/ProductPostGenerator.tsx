"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Facebook, ImageDown, Search, X, AlertTriangle, ExternalLink } from 'lucide-react';
import type { StoreProduct } from '../lib/types';
import { deviceTypeLabelAr, displayModel } from '../lib/product-post';
import { drawProductPost, generateProductPostPng } from '../lib/product-post-image';
import { generateProductPostText } from '../lib/post-text';
import { formatPrice } from '../lib/site';

interface Props {
    ar: boolean;
    facebookConfigured: boolean;
    onToast: (message: string, type: 'success' | 'error') => void;
    onPublished: () => void;
}

/**
 * Single-product Facebook post generator (approved design): search/select
 * any product, live canvas preview, download PNG, or publish to the Page
 * after confirming the exact caption — same confirm pattern as the
 * catalog post. Nothing publishes without the admin pressing confirm.
 */
export default function ProductPostGenerator({ ar, facebookConfigured, onToast, onPublished }: Props) {
    const [products, setProducts] = useState<StoreProduct[]>([]);
    const [query, setQuery] = useState('');
    const [selected, setSelected] = useState<StoreProduct | null>(null);
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [caption, setCaption] = useState('');
    const [publishing, setPublishing] = useState(false);
    const [duplicate, setDuplicate] = useState(false);
    const [publishedUrl, setPublishedUrl] = useState('');
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        let cancelled = false;
        fetch('/api/products')
            .then((res) => (res.ok ? res.json() : []))
            .then((data: StoreProduct[]) => {
                if (cancelled || !Array.isArray(data)) return;
                setProducts(data);
                // Default: most expensive laptop, like the approved sample.
                const laptops = data
                    .filter((p) => p.category.toLowerCase() === 'laptop')
                    .sort((a, b) => b.price - a.price);
                setSelected(laptops[0] || data[0] || null);
            })
            .catch(() => undefined);
        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        if (selected && canvasRef.current) {
            drawProductPost(canvasRef.current, selected).catch(() => undefined);
        }
    }, [selected]);

    const results = useMemo(() => {
        const q = query.trim().toLowerCase();
        const pool = q
            ? products.filter(
                  (p) =>
                      p.model.toLowerCase().includes(q) ||
                      (p.specs || '').toLowerCase().includes(q) ||
                      (p.brand || '').toLowerCase().includes(q)
              )
            : [...products].sort((a, b) => b.price - a.price);
        return pool.slice(0, 8);
    }, [products, query]);

    const download = useCallback(async () => {
        if (!selected) return;
        try {
            const blob = await generateProductPostPng(selected);
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `hi-sense-${displayModel(selected).replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.png`;
            a.click();
            URL.revokeObjectURL(url);
            onToast(ar ? 'تم تنزيل صورة المنشور' : 'Post image downloaded', 'success');
        } catch (err) {
            onToast(err instanceof Error ? err.message : 'Generation failed', 'error');
        }
    }, [selected, ar, onToast]);

    const openConfirm = () => {
        if (!selected) return;
        setCaption(generateProductPostText(selected));
        setDuplicate(false);
        setConfirmOpen(true);
    };

    const publish = async (force = false) => {
        if (!selected) return;
        setPublishing(true);
        try {
            const image = await generateProductPostPng(selected);
            const formData = new FormData();
            formData.set('image', image, 'hi-sense-product.png');
            formData.set('productId', selected.id);
            formData.set('caption', caption);
            formData.set('force', String(force));
            const res = await fetch('/api/admin/facebook/product-post', { method: 'POST', body: formData });
            const data = await res.json().catch(() => ({}));
            if (res.status === 409) {
                setDuplicate(true);
                throw new Error(ar ? 'نفس منشور المنتج اتنشر من أقل من ساعة.' : data.error);
            }
            if (!res.ok) throw new Error(data.error || 'Publish failed');
            setPublishedUrl(data.url || '');
            setDuplicate(false);
            setConfirmOpen(false);
            onToast(ar ? 'اتنشر منشور المنتج على فيسبوك' : 'Product post published', 'success');
            onPublished();
        } catch (err) {
            onToast(err instanceof Error ? err.message : 'Publish failed', 'error');
        } finally {
            setPublishing(false);
        }
    };

    return (
        <section className="card p-6 lg:col-span-2">
            <h2 className="font-bold text-lg flex items-center gap-2 mb-1">
                <ImageDown className="w-5 h-5 text-blue" />
                {ar ? 'صورة منشور لمنتج واحد' : 'Single-product post image'}
            </h2>
            <p className="text-sm text-muted leading-relaxed mb-5">
                {ar
                    ? 'اختار أي منتج وهيتولد له منشور بالتصميم الجديد: اللوجو ونوع الجهاز فوق، الاسم والسعر، وصورة المنتج يمين والمواصفات شمال. نزّل الصورة أو انشرها على صفحة فيسبوك بعد تأكيد النص.'
                    : 'Pick any product to generate its post image in the new design. Download it or publish to Facebook after confirming the exact caption.'}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                    <label className="relative block mb-3">
                        <Search className="w-4 h-4 text-muted absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
                        <input
                            type="search"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder={ar ? 'ابحث عن منتج بالاسم أو المواصفات...' : 'Search products...'}
                            aria-label={ar ? 'ابحث عن منتج' : 'Search products'}
                            className="input-base ps-10"
                        />
                    </label>
                    <ul className="divide-y divide-line border border-line rounded-xl overflow-hidden">
                        {results.map((p) => (
                            <li key={p.id}>
                                <button
                                    type="button"
                                    onClick={() => setSelected(p)}
                                    className={`w-full text-start px-4 py-3 flex items-center justify-between gap-3 transition-colors ${
                                        selected?.id === p.id ? 'bg-mint/10' : 'hover:bg-surface-2'
                                    }`}
                                >
                                    <span className="min-w-0">
                                        <span className="block font-semibold text-sm truncate" dir="auto">
                                            {displayModel(p)}
                                        </span>
                                        <span className="block text-xs text-muted">{deviceTypeLabelAr(p)}</span>
                                    </span>
                                    <span className="text-sm font-bold text-navy shrink-0">
                                        {formatPrice(p.price)} {ar ? 'جنيه' : 'EGP'}
                                    </span>
                                </button>
                            </li>
                        ))}
                        {results.length === 0 && (
                            <li className="px-4 py-6 text-sm text-muted text-center">
                                {ar ? 'مفيش منتجات مطابقة للبحث.' : 'No matching products.'}
                            </li>
                        )}
                    </ul>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-5">
                        <button type="button" onClick={download} disabled={!selected} className="btn-ghost py-3.5">
                            <ImageDown className="w-4 h-4 text-mint" />
                            {ar ? 'تنزيل الصورة PNG' : 'Download PNG'}
                        </button>
                        <button
                            type="button"
                            onClick={openConfirm}
                            disabled={!selected || !facebookConfigured || publishing}
                            className="btn-primary py-3.5"
                        >
                            <Facebook className="w-4 h-4" />
                            {ar ? 'نشر المنتج على فيسبوك' : 'Publish product to Facebook'}
                        </button>
                    </div>
                    {!facebookConfigured && (
                        <p className="text-xs text-muted mt-2">
                            {ar
                                ? 'فيسبوك مش مربوط على السيرفر، فالنشر مقفول — التنزيل شغال عادي.'
                                : 'Facebook is not configured; download still works.'}
                        </p>
                    )}
                    {publishedUrl && (
                        <a
                            href={publishedUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-4 flex items-center gap-2 text-sm font-semibold text-mint hover:underline"
                        >
                            <ExternalLink className="w-4 h-4" />
                            {ar ? 'شوف منشور المنتج على فيسبوك' : 'View the product post'}
                        </a>
                    )}
                </div>

                <div>
                    <div className="text-xs font-bold text-muted uppercase tracking-wide mb-2">
                        {ar ? 'معاينة الصورة' : 'Image preview'}
                    </div>
                    <canvas
                        ref={canvasRef}
                        width={1080}
                        height={1350}
                        className="w-full h-auto rounded-2xl border border-line bg-[#FAF9F6]"
                        aria-label={selected ? displayModel(selected) : undefined}
                    />
                </div>
            </div>

            {confirmOpen && selected && (
                <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-navy/40 backdrop-blur-sm" role="dialog" aria-modal="true">
                    <div className="card w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
                        <div className="flex items-start justify-between mb-4">
                            <h2 className="font-bold text-lg">
                                {ar ? 'تأكيد نشر منشور المنتج' : 'Confirm product post'}
                            </h2>
                            <button
                                type="button"
                                onClick={() => setConfirmOpen(false)}
                                aria-label={ar ? 'إلغاء' : 'Cancel'}
                                className="p-1.5 text-muted hover:text-ink"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <p className="text-sm text-muted mb-3">
                            {ar
                                ? `ده نص المنشور بالظبط زي ما هيتنشر على صفحة Hi-sense MG مع صورة ${displayModel(selected)}. تقدر تعدل قبل النشر.`
                                : 'Exact caption published with the product image. You can edit before posting.'}
                        </p>
                        <textarea
                            value={caption}
                            onChange={(e) => setCaption(e.target.value)}
                            rows={12}
                            maxLength={2000}
                            dir="auto"
                            aria-label={ar ? 'نص المنشور' : 'Post caption'}
                            className="input-base leading-relaxed mb-4"
                        />
                        {duplicate && (
                            <p className="flex items-center gap-2 text-sm text-amber-700 bg-amber-500/10 border border-amber-500/25 rounded-lg px-3.5 py-2.5 mb-4">
                                <AlertTriangle className="w-4 h-4 shrink-0" />
                                {ar
                                    ? 'نفس منشور المنتج اتنشر من أقل من ساعة. دوس "انشر برضه" لو متأكد.'
                                    : 'Identical product post published within the last hour.'}
                            </p>
                        )}
                        <div className="flex gap-3">
                            <button type="button" onClick={() => setConfirmOpen(false)} disabled={publishing} className="btn-ghost flex-1">
                                {ar ? 'إلغاء' : 'Cancel'}
                            </button>
                            <button
                                type="button"
                                onClick={() => publish(duplicate)}
                                disabled={publishing}
                                className="btn-primary flex-1"
                            >
                                {publishing
                                    ? ar ? 'جاري النشر...' : 'Publishing...'
                                    : duplicate
                                      ? ar ? 'انشر برضه' : 'Publish anyway'
                                      : ar ? 'انشر المنشور' : 'Publish post'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </section>
    );
}
