"use client";

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
    Database, Laptop, Cpu, UploadCloud, FileSpreadsheet, Plus, Facebook, Clapperboard,
    History, RotateCcw, ImageDown, X, CheckCircle2, AlertTriangle, ExternalLink, KeyRound,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import AddDeviceModal from '../components/AddDeviceModal';
import Toast from '../components/Toast';
import { ClientPostGenerator, type ClientPostGeneratorRef } from '../components/ClientPostGenerator';
import ProductPostGenerator from '../components/ProductPostGenerator';
import { generateCatalogPostText } from '../lib/post-text';
import { formatPrice } from '../lib/site';
import type { StoreProduct } from '../lib/types';

interface AdminStatus {
    counts: { total: number; laptops: number; pcs: number };
    dbMode: string;
    lastImportAt: string | null;
    backups: { ts: string; count: number }[];
    audit: { ts: string; action: string; actor?: string; detail?: string }[];
    facebook: { configured: boolean };
}

interface ImportSummary {
    laptopsAdded: number;
    pcsAdded: number;
    totalAdded: number;
    categoriesReplaced: string[];
    comparison: { new: string[]; deleted: string[]; unchanged: string[] };
}

interface FbPreview {
    postText: string;
    reelCaption: string;
    counts: { total: number; laptops: number; pcs: number };
    configured: boolean;
}

type ConfirmKind = 'post' | 'reel' | 'rollback' | null;

async function generateReelVideo(products: StoreProduct[], onProgress: (msg: string) => void): Promise<Blob> {
    const mimeCandidates = [
        'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
        'video/mp4;codecs=avc1',
        'video/mp4',
    ];
    const mimeType = mimeCandidates.find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m));
    if (!mimeType) {
        throw new Error('المتصفح ده مش بيدعم تسجيل MP4. جرب Chrome حديث أو Safari، أو ارفع الريل يدوياً.');
    }

    const W = 720;
    const H = 1280;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas غير متاح في المتصفح');

    const laptops = products.filter((p) => p.category.toLowerCase() === 'laptop');
    const pcs = products.filter((p) => p.category.toLowerCase() === 'pc');
    const top = [...laptops].sort((a, b) => b.price - a.price).slice(0, 5);
    const minLaptop = laptops.length ? Math.min(...laptops.map((p) => p.price)) : 0;

    type Slide = { title: string; lines: string[]; accent?: string };
    const slides: Slide[] = [
        {
            title: 'Hi-sense MG',
            lines: [
                `${products.length} products available`,
                `${laptops.length} laptops · ${pcs.length} PC parts`,
                minLaptop ? `Laptops from ${formatPrice(minLaptop)} EGP` : '',
                'Heliopolis, Cairo',
            ],
            accent: '#1E2859',
        },
        ...top.map((p) => ({
            title: p.model,
            lines: [p.specs.slice(0, 70), `${formatPrice(p.price)} EGP`],
            accent: '#4A7DFF',
        })),
        {
            title: 'PC parts',
            lines: [
                `${pcs.length} items in stock`,
                'RAM · SSD · Monitors · VGA',
                'See the full catalog online',
            ],
            accent: '#1E2859',
        },
        {
            title: 'Hi-sense MG',
            lines: ['hi-sense-mg.vercel.app', '+20 100 586 2727', 'Facebook: Hi-sense MG', 'Heliopolis, Cairo'],
            accent: '#1E2859',
        },
    ];

    const wrap = (text: string, maxWidth: number): string[] => {
        const words = text.split(/\s+/);
        const lines: string[] = [];
        let line = '';
        for (const word of words) {
            const test = line ? `${line} ${word}` : word;
            if (ctx.measureText(test).width > maxWidth && line) {
                lines.push(line);
                line = word;
            } else {
                line = test;
            }
        }
        if (line) lines.push(line);
        return lines;
    };

    const draw = (slide: Slide, progress: number) => {
        ctx.fillStyle = '#FAF9F6';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = slide.accent || '#1E2859';
        ctx.fillRect(0, 0, W, 10);
        ctx.fillRect(56, 150, 64, 8);
        // Logo mark
        ctx.fillStyle = '#1E2859';
        ctx.beginPath();
        ctx.roundRect(56, 64, 64, 64, 14);
        ctx.fill();
        ctx.fillStyle = '#FAF9F6';
        ctx.font = '800 40px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('H', 88, 110);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#8B98A5';
        ctx.font = '600 30px sans-serif';
        ctx.fillText('Hi-sense MG', 140, 108);

        const alpha = Math.min(1, progress * 4, (1 - progress) * 4 + 0.15);
        ctx.globalAlpha = Math.max(0.15, alpha);
        ctx.fillStyle = '#1E2859';
        ctx.font = '800 58px sans-serif';
        let y = 360;
        for (const line of wrap(slide.title, W - 112)) {
            ctx.fillText(line, 56, y);
            y += 70;
        }
        y += 30;
        ctx.font = '500 38px sans-serif';
        for (const raw of slide.lines.filter(Boolean)) {
            const isPrice = /EGP$/.test(raw);
            ctx.fillStyle = isPrice ? '#1E2859' : '#475467';
            if (isPrice) ctx.font = '800 52px sans-serif';
            for (const line of wrap(raw, W - 112)) {
                ctx.fillText(line, 56, y);
                y += isPrice ? 64 : 52;
            }
            ctx.font = '500 38px sans-serif';
            y += 14;
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#26313F';
        ctx.fillRect(56, H - 70, W - 112, 6);
        ctx.fillStyle = '#1E2859';
        ctx.fillRect(56, H - 70, (W - 112) * progress, 6);
    };

    const stream = canvas.captureStream(30);
    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 1_200_000 });
    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
    };
    const stopped = new Promise<void>((resolve) => {
        recorder.onstop = () => resolve();
    });

    const slideMs = 2200;
    const totalMs = slides.length * slideMs;
    recorder.start(250);
    const start = performance.now();
    await new Promise<void>((resolve) => {
        const frame = (now: number) => {
            const elapsed = now - start;
            if (elapsed >= totalMs) {
                resolve();
                return;
            }
            const idx = Math.min(slides.length - 1, Math.floor(elapsed / slideMs));
            draw(slides[idx], (elapsed - idx * slideMs) / slideMs);
            onProgress(`بنولد الريل... ${Math.min(100, Math.round((elapsed / totalMs) * 100))}%`);
            requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
        const iv = setInterval(() => frame(performance.now()), 100);
        const check = setInterval(() => {
            if (performance.now() - start >= totalMs) { clearInterval(iv); clearInterval(check); }
        }, 200);
    });
    recorder.stop();
    await stopped;
    return new Blob(chunks, { type: 'video/mp4' });
}

export default function AdminPage() {
    const { user, isAdmin, loading } = useAuth();
    const { language } = useLanguage();
    const ar = language === 'ar';

    const [status, setStatus] = useState<AdminStatus | null>(null);
    const [file, setFile] = useState<File | null>(null);
    const [dragging, setDragging] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [publishAfterUpload, setPublishAfterUpload] = useState(false);
    const [summary, setSummary] = useState<ImportSummary | null>(null);
    const [showAddModal, setShowAddModal] = useState(false);
    const [preview, setPreview] = useState<FbPreview | null>(null);
    const [confirmKind, setConfirmKind] = useState<ConfirmKind>(null);
    const [confirmText, setConfirmText] = useState('');
    const [publishing, setPublishing] = useState(false);
    const [progressMsg, setProgressMsg] = useState('');
    const [fbResult, setFbResult] = useState<{ url: string; kind: string } | null>(null);
    const [duplicateKind, setDuplicateKind] = useState<'post' | 'reel' | null>(null);
    const [fbHealth, setFbHealth] = useState<{ canPublish: boolean; tokenPageName: string | null; scopes: string[]; problems: string[] } | null>(null);
    const [checkingFb, setCheckingFb] = useState(false);
    const checkFacebook = async () => {
        setCheckingFb(true);
        try {
            const res = await fetch('/api/admin/facebook/health');
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.error || 'Health check failed');
            setFbHealth(data);
        } catch (err) {
            showToast(err instanceof Error ? err.message : 'Health check failed', 'error');
        } finally {
            setCheckingFb(false);
        }
    };
    const [generatingImages, setGeneratingImages] = useState(false);
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmNewPassword, setConfirmNewPassword] = useState('');
    const [changingPassword, setChangingPassword] = useState(false);
    const [toast, setToast] = useState({ visible: false, message: '', type: 'success' as 'success' | 'error' });
    const postGenRef = useRef<ClientPostGeneratorRef>(null);

    const showToast = useCallback((message: string, type: 'success' | 'error') => {
        setToast({ visible: true, message, type });
    }, []);

    const handleChangePassword = async (e: React.FormEvent) => {
        e.preventDefault();
        if (newPassword.length < 10) {
            showToast(ar ? 'كلمة المرور الجديدة لازم تكون 10 حروف على الأقل.' : 'New password must be at least 10 characters.', 'error');
            return;
        }
        if (newPassword !== confirmNewPassword) {
            showToast(ar ? 'كلمتا المرور مش زي بعض.' : 'Passwords do not match.', 'error');
            return;
        }
        setChangingPassword(true);
        try {
            const res = await fetch('/api/admin/change-password', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ currentPassword, newPassword }),
            });
            const data = await res.json().catch(() => ({}));
            if (res.ok && data.success) {
                setCurrentPassword('');
                setNewPassword('');
                setConfirmNewPassword('');
                showToast(ar ? 'اتغيرت كلمة المرور بنجاح.' : 'Password changed successfully.', 'success');
                refreshStatus();
            } else {
                showToast(
                    ar ? 'معرفناش نغير كلمة المرور. اتأكد من كلمة المرور الحالية.' : data.error || 'Password change failed.',
                    'error'
                );
            }
        } catch {
            showToast(ar ? 'مشكلة في الاتصال. حاول تاني.' : 'Connection error. Please try again.', 'error');
        } finally {
            setChangingPassword(false);
        }
    };

    const refreshStatus = useCallback(async () => {
        try {
            const res = await fetch('/api/admin/status');
            if (res.ok) setStatus(await res.json());
        } catch {
            // Status card simply stays empty; actions still work.
        }
    }, []);

    const refreshPreview = useCallback(async () => {
        try {
            const res = await fetch('/api/admin/facebook/preview');
            if (res.ok) setPreview(await res.json());
        } catch {
            setPreview(null);
        }
    }, []);

    useEffect(() => {
        if (isAdmin) {
            refreshStatus();
            refreshPreview();
        }
    }, [isAdmin, refreshStatus, refreshPreview]);

    if (loading) {
        return <div className="max-w-5xl mx-auto px-4 pt-16 text-center text-muted">{ar ? 'جاري التحميل...' : 'Loading...'}</div>;
    }
    if (!user || !isAdmin) {
        return (
            <div className="max-w-md mx-auto px-4 pt-20 text-center">
                <div className="card p-8">
                    <h1 className="text-2xl font-extrabold mb-2">{ar ? 'لوحة التحكم' : 'Admin panel'}</h1>
                    <p className="text-muted text-sm mb-6">
                        {ar ? 'لازم تسجل دخول بحساب الأدمن عشان توصل هنا.' : 'Sign in with the admin account to continue.'}
                    </p>
                    <Link href="/login" className="btn-primary w-full">
                        {ar ? 'تسجيل الدخول' : 'Login'}
                    </Link>
                </div>
            </div>
        );
    }

    const pickFile = (f: File | null) => {
        if (!f) return;
        const name = f.name.toLowerCase();
        if (!name.endsWith('.xlsx') && !name.endsWith('.csv')) {
            showToast(ar ? 'الملف لازم يكون .xlsx أو .csv' : 'Only .xlsx or .csv files', 'error');
            return;
        }
        if (f.size > 5 * 1024 * 1024) {
            showToast(ar ? 'الملف أكبر من 5MB' : 'File is larger than 5MB', 'error');
            return;
        }
        setFile(f);
    };

    const openConfirm = async (kind: 'post' | 'reel') => {
        await refreshPreview();
        setConfirmKind(kind);
    };

    // Keep the confirm textarea in sync with the freshest preview.
    const confirmDefaultText = confirmKind === 'reel' ? preview?.reelCaption || '' : preview?.postText || '';

    const handleUpload = async () => {
        if (!file) return;
        setUploading(true);
        setSummary(null);
        try {
            const formData = new FormData();
            formData.set('file', file);
            const res = await fetch('/api/admin/upload-excel', { method: 'POST', body: formData });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.error || 'Upload failed');
            setSummary(data.summary);
            showToast(ar ? 'تم تحديث المنتجات' : 'Products updated', 'success');
            setFile(null);
            await refreshStatus();
            await refreshPreview();
            if (publishAfterUpload) {
                // Omar chose "publish after update" for THIS upload; still show
                // the exact text and require confirmation before posting.
                setConfirmText('');
                setConfirmKind('post');
            }
        } catch (err) {
            showToast(err instanceof Error ? err.message : 'Upload failed', 'error');
        } finally {
            setUploading(false);
        }
    };

    const publishPost = async (force = false) => {
        setPublishing(true);
        setProgressMsg(ar ? 'بننشر المنشور على فيسبوك...' : 'Publishing post...');
        try {
            const res = await fetch('/api/admin/facebook/post', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text: confirmText || confirmDefaultText, force }),
            });
            const data = await res.json().catch(() => ({}));
            if (res.status === 409) {
                setDuplicateKind('post');
                throw new Error(ar ? 'نفس الكتالوج اتنشر من أقل من ساعة.' : data.error);
            }
            if (!res.ok) throw new Error(data.error || 'Publish failed');
            setFbResult({ url: data.url, kind: data.kind });
            setDuplicateKind(null);
            setConfirmKind(null);
            showToast(ar ? 'اتنشر المنشور على فيسبوك' : 'Post published', 'success');
            refreshStatus();
        } catch (err) {
            showToast(err instanceof Error ? err.message : 'Publish failed', 'error');
        } finally {
            setPublishing(false);
            setProgressMsg('');
        }
    };

    const publishReel = async (force = false) => {
        setPublishing(true);
        try {
            const res = await fetch('/api/products');
            if (!res.ok) throw new Error('Could not load products');
            const products: StoreProduct[] = await res.json();
            const video = await generateReelVideo(products, setProgressMsg);
            if (video.size > 4 * 1024 * 1024) {
                throw new Error(ar ? 'حجم الريل أكبر من المسموح للرفع. جرب تاني.' : 'Reel file is too large to upload. Please retry.');
            }
            setProgressMsg(ar ? 'بنرفع الريل على فيسبوك...' : 'Uploading reel...');
            const formData = new FormData();
            formData.set('video', video, 'hi-sense-reel.mp4');
            formData.set('caption', confirmText || confirmDefaultText);
            formData.set('force', String(force));
            const uploadRes = await fetch('/api/admin/facebook/reel', { method: 'POST', body: formData, signal: AbortSignal.timeout(75000) });
            const data = await uploadRes.json().catch(() => ({}));
            if (uploadRes.status === 409) {
                setDuplicateKind('reel');
                throw new Error(ar ? 'نفس الكتالوج اتنشر كريل من أقل من ساعة.' : data.error);
            }
            if (!uploadRes.ok) throw new Error(data.error || `Publish failed (HTTP ${uploadRes.status})`);
            setFbResult({ url: data.url, kind: data.kind });
            setDuplicateKind(null);
            setConfirmKind(null);
            showToast(
                data.kind === 'reel'
                    ? ar ? 'اتنشر الريل على فيسبوك' : 'Reel published'
                    : ar ? 'اتنشر كفيديو عادي (مش ريل) — شوف الرابط' : 'Published as a regular video',
                'success'
            );
            refreshStatus();
        } catch (err) {
            showToast(err instanceof Error ? err.message : 'Publish failed', 'error');
        } finally {
            setPublishing(false);
            setProgressMsg('');
        }
    };

    const handleRollback = async () => {
        setPublishing(true);
        try {
            const res = await fetch('/api/admin/rollback', { method: 'POST' });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.error || 'Rollback failed');
            showToast(
                ar
                    ? `تم الاسترجاع: ${data.restored.count} منتج من نسخة ${new Date(data.restored.ts).toLocaleString()}`
                    : `Restored ${data.restored.count} products`,
                'success'
            );
            setConfirmKind(null);
            await refreshStatus();
            await refreshPreview();
        } catch (err) {
            showToast(err instanceof Error ? err.message : 'Rollback failed', 'error');
        } finally {
            setPublishing(false);
        }
    };

    const handleGenerateImages = async () => {
        setGeneratingImages(true);
        try {
            const res = await fetch('/api/products');
            if (!res.ok) throw new Error('Could not load products');
            const products: StoreProduct[] = await res.json();
            await postGenRef.current?.generatePost(products, undefined, generateCatalogPostText(products));
            showToast(ar ? 'تم تنزيل صور المنشور' : 'Post images downloaded', 'success');
        } catch (err) {
            showToast(err instanceof Error ? err.message : 'Generation failed', 'error');
        } finally {
            setGeneratingImages(false);
            setProgressMsg('');
        }
    };

    const statCards = [
        { label: ar ? 'كل المنتجات' : 'Total products', value: status?.counts.total ?? '—', icon: Database, color: 'text-mint' },
        { label: ar ? 'لابتوب' : 'Laptops', value: status?.counts.laptops ?? '—', icon: Laptop, color: 'text-blue' },
        { label: ar ? 'قطع كمبيوتر' : 'PC parts', value: status?.counts.pcs ?? '—', icon: Cpu, color: 'text-ink' },
    ];

    return (
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 pb-8">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-7">
                <div>
                    <h1 className="text-3xl font-extrabold">{ar ? 'لوحة التحكم' : 'Admin panel'}</h1>
                    <p className="text-sm text-muted mt-1">
                        {status
                            ? `${ar ? 'قاعدة البيانات' : 'Database'}: ${status.dbMode === 'redis' ? 'Redis' : ar ? 'ملف محلي (تطوير)' : 'Local dev file'}${
                                  status.lastImportAt
                                      ? ` · ${ar ? 'آخر تحديث إكسل' : 'Last Excel import'}: ${new Date(status.lastImportAt).toLocaleString()}`
                                      : ''
                              }`
                            : ar ? 'جاري تحميل الحالة...' : 'Loading status...'}
                    </p>
                </div>
                <button type="button" onClick={() => setShowAddModal(true)} className="btn-primary">
                    <Plus className="w-4 h-4" />
                    {ar ? 'إضافة منتج' : 'Add product'}
                </button>
            </div>

            <div className="grid grid-cols-3 gap-3 sm:gap-5 mb-6">
                {statCards.map((s) => (
                    <div key={s.label} className="card px-4 py-5 flex items-center gap-4">
                        <s.icon className={`w-7 h-7 ${s.color} shrink-0 hidden sm:block`} />
                        <div>
                            <div className={`text-2xl sm:text-3xl font-extrabold ${s.color}`}>{s.value}</div>
                            <div className="text-xs sm:text-sm text-muted">{s.label}</div>
                        </div>
                    </div>
                ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Excel upload */}
                <section className="card p-6">
                    <h2 className="font-bold text-lg flex items-center gap-2 mb-1">
                        <FileSpreadsheet className="w-5 h-5 text-mint" />
                        {ar ? 'تحديث المنتجات من إكسل' : 'Update products from Excel'}
                    </h2>
                    <p className="text-sm text-muted leading-relaxed mb-5">
                        {ar
                            ? 'شيت اللابتوب بيبدل اللابتوبات بس، وشيت الكمبيوتر بيبدل قطع الكمبيوتر بس. قبل أي تحديث بتتاخد نسخة احتياطية تلقائياً. (.xlsx أو .csv — حد أقصى 5MB)'
                            : 'Laptop sheet replaces laptops only; PC sheet replaces PC only. A backup is taken first. (.xlsx/.csv, max 5MB)'}
                    </p>

                    <div
                        role="button"
                        tabIndex={0}
                        aria-label={ar ? 'اختر ملف الإكسل' : 'Choose Excel file'}
                        onClick={() => document.getElementById('excel-input')?.click()}
                        onKeyDown={(e) => e.key === 'Enter' && document.getElementById('excel-input')?.click()}
                        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                        onDragLeave={() => setDragging(false)}
                        onDrop={(e) => {
                            e.preventDefault();
                            setDragging(false);
                            pickFile(e.dataTransfer.files?.[0] ?? null);
                        }}
                        className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-colors ${
                            dragging ? 'border-mint bg-mint/5' : 'border-line hover:border-navy/30'
                        }`}
                    >
                        <UploadCloud className="w-10 h-10 text-muted mx-auto mb-3" />
                        {file ? (
                            <>
                                <div className="font-semibold" dir="ltr">{file.name}</div>
                                <div className="text-xs text-muted mt-1">{(file.size / 1024).toFixed(0)} KB</div>
                            </>
                        ) : (
                            <div className="text-sm text-muted">
                                {ar ? 'اسحب الملف هنا أو دوس للاختيار' : 'Drop the file here or click to browse'}
                            </div>
                        )}
                        <input
                            id="excel-input"
                            type="file"
                            accept=".xlsx,.csv"
                            className="hidden"
                            onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
                        />
                    </div>

                    <label className="flex items-start gap-2.5 mt-5 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={publishAfterUpload}
                            onChange={(e) => setPublishAfterUpload(e.target.checked)}
                            className="mt-0.5 w-4 h-4 accent-[#1E2859]"
                        />
                        <span className="text-sm">
                            {ar ? 'نشر منشور فيسبوك بعد التحديث' : 'Publish a Facebook post after the update'}
                            <span className="block text-xs text-muted mt-0.5">
                                {ar
                                    ? 'هنوريك النص بالظبط وتأكد قبل النشر — مفيش نشر تلقائي من غير تأكيدك.'
                                    : 'You will see the exact text and confirm before anything is posted.'}
                            </span>
                        </span>
                    </label>

                    <button
                        type="button"
                        onClick={handleUpload}
                        disabled={!file || uploading}
                        className="btn-primary w-full py-3.5 mt-5"
                    >
                        <UploadCloud className="w-4 h-4" />
                        {uploading ? (ar ? 'جاري التحديث...' : 'Updating...') : ar ? 'رفع وتحديث المنتجات' : 'Upload & update'}
                    </button>

                    {summary && (
                        <div className="mt-5 bg-mint/5 border border-mint/25 rounded-xl p-4 text-sm space-y-2">
                            <div className="flex items-center gap-2 font-semibold">
                                <CheckCircle2 className="w-4 h-4 text-mint" />
                                {ar
                                    ? `تم: ${summary.laptopsAdded} لابتوب، ${summary.pcsAdded} قطعة كمبيوتر`
                                    : `Done: ${summary.laptopsAdded} laptops, ${summary.pcsAdded} PC parts`}
                            </div>
                            <p className="text-muted">
                                {ar ? 'جديد' : 'New'}: {summary.comparison.new.length} ·{' '}
                                {ar ? 'اتشال' : 'Removed'}: {summary.comparison.deleted.length} ·{' '}
                                {ar ? 'زي ما هو' : 'Unchanged'}: {summary.comparison.unchanged.length}
                            </p>
                            {summary.comparison.new.length > 0 && (
                                <p className="text-muted" dir="auto">
                                    + {summary.comparison.new.slice(0, 6).join('، ')}
                                    {summary.comparison.new.length > 6 ? '...' : ''}
                                </p>
                            )}
                            {summary.comparison.deleted.length > 0 && (
                                <p className="text-muted" dir="auto">
                                    − {summary.comparison.deleted.slice(0, 6).join('، ')}
                                    {summary.comparison.deleted.length > 6 ? '...' : ''}
                                </p>
                            )}
                        </div>
                    )}
                </section>

                {/* Facebook */}
                <section className="card p-6">
                    <h2 className="font-bold text-lg flex items-center gap-2 mb-1">
                        <Facebook className="w-5 h-5 text-blue" />
                        {ar ? 'النشر على فيسبوك' : 'Facebook publishing'}
                    </h2>
                    <p className="text-sm text-muted leading-relaxed mb-4">
                        {preview?.configured
                            ? ar
                                ? 'مربوط بصفحة Hi-sense MG. اختار كل مرة: منشور، ريل، أو الاتنين — وهنوريك النص بالظبط قبل النشر.'
                                : 'Connected to the Hi-sense MG page. Choose each time; you confirm the exact text first.'
                            : ar
                              ? 'فيسبوك مش مربوط على السيرفر (FACEBOOK_PAGE_ID / FACEBOOK_PAGE_ACCESS_TOKEN).'
                              : 'Facebook is not configured on the server.'}
                    </p>

                    {preview && (
                        <div className="bg-surface-2 border border-line rounded-xl p-4 mb-5">
                            <div className="text-xs font-bold text-muted uppercase tracking-wide mb-2">
                                {ar ? 'معاينة نص المنشور' : 'Post text preview'}
                            </div>
                            <pre className="text-sm whitespace-pre-wrap leading-relaxed font-sans" dir="auto">
                                {preview.postText}
                            </pre>
                        </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <button
                            type="button"
                            disabled={!preview?.configured || publishing}
                            onClick={() => { setConfirmText(''); openConfirm('post'); }}
                            className="btn-primary py-3.5"
                        >
                            <Facebook className="w-4 h-4" />
                            {ar ? 'نشر المنشور الآن' : 'Publish post now'}
                        </button>
                        <button
                            type="button"
                            disabled={!preview?.configured || publishing}
                            onClick={() => { setConfirmText(''); openConfirm('reel'); }}
                            className="btn-ghost py-3.5"
                        >
                            <Clapperboard className="w-4 h-4 text-blue" />
                            {ar ? 'توليد ونشر الريل' : 'Generate & publish reel'}
                        </button>
                    </div>

                    <button type="button" onClick={checkFacebook} disabled={checkingFb} className="btn-ghost py-2.5 mt-3 w-full sm:w-auto">
                        {checkingFb ? (ar ? 'بنتأكد...' : 'Checking...') : ar ? 'فحص اتصال فيسبوك' : 'Check Facebook connection'}
                    </button>
                    {fbHealth && (
                        <div className={`mt-3 rounded-xl border p-4 text-sm leading-relaxed ${fbHealth.canPublish ? 'border-mint/40 bg-mint/10' : 'border-amber-300 bg-amber-50'}`} dir="auto">
                            {fbHealth.canPublish
                                ? ar ? `الاتصال سليم: التوكن بتاع ${fbHealth.tokenPageName || 'الصفحة'} وجاهز للنشر.` : 'Connection OK and ready to publish.'
                                : fbHealth.problems.map((problem, i) => <p key={i}>{problem}</p>)}
                            {fbHealth.scopes.length > 0 && (
                                <p className="text-muted mt-2" dir="ltr">Scopes: {fbHealth.scopes.join(', ')}</p>
                            )}
                        </div>
                    )}

                    {progressMsg && <p className="text-sm text-blue mt-4">{progressMsg}</p>}

                    {fbResult && (
                        <a
                            href={fbResult.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-4 flex items-center gap-2 text-sm font-semibold text-mint hover:underline"
                        >
                            <ExternalLink className="w-4 h-4" />
                            {ar ? 'شوف اللي اتنشر على فيسبوك' : 'View published item'} ({fbResult.kind})
                        </a>
                    )}

                    <div className="border-t border-line mt-6 pt-5">
                        <button
                            type="button"
                            onClick={handleGenerateImages}
                            disabled={generatingImages}
                            className="btn-ghost w-full"
                        >
                            <ImageDown className="w-4 h-4 text-mint" />
                            {generatingImages
                                ? progressMsg || (ar ? 'جاري التوليد...' : 'Generating...')
                                : ar
                                  ? 'تنزيل صور المنشور يدوياً (ZIP)'
                                  : 'Download post images manually (ZIP)'}
                        </button>
                        <p className="text-xs text-muted mt-2">
                            {ar
                                ? 'الطريقة اليدوية القديمة لسه موجودة لو حبيت تنشر بنفسك.'
                                : 'The old manual flow is still available.'}
                        </p>
                    </div>
                </section>

                <ProductPostGenerator
                    ar={ar}
                    facebookConfigured={!!preview?.configured}
                    onToast={showToast}
                    onPublished={() => { refreshStatus(); refreshPreview(); }}
                />

                {/* Change password */}
                <section className="card p-6 lg:col-span-2">
                    <h2 className="font-bold text-lg flex items-center gap-2 mb-1">
                        <KeyRound className="w-5 h-5 text-blue" />
                        {ar ? 'تغيير كلمة المرور' : 'Change password'}
                    </h2>
                    <p className="text-sm text-muted mb-4">
                        {ar
                            ? 'غيّر كلمة سر حساب الأدمن في أي وقت. الجديدة لازم تكون 10 حروف على الأقل.'
                            : 'Rotate the admin password anytime. The new one must be at least 10 characters.'}
                    </p>
                    <form onSubmit={handleChangePassword} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <input
                            type="password"
                            autoComplete="current-password"
                            required
                            maxLength={200}
                            value={currentPassword}
                            onChange={(e) => setCurrentPassword(e.target.value)}
                            placeholder={ar ? 'كلمة المرور الحالية' : 'Current password'}
                            aria-label={ar ? 'كلمة المرور الحالية' : 'Current password'}
                            className="input-base"
                            dir="ltr"
                        />
                        <input
                            type="password"
                            autoComplete="new-password"
                            required
                            minLength={10}
                            maxLength={200}
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            placeholder={ar ? 'كلمة المرور الجديدة' : 'New password'}
                            aria-label={ar ? 'كلمة المرور الجديدة' : 'New password'}
                            className="input-base"
                            dir="ltr"
                        />
                        <input
                            type="password"
                            autoComplete="new-password"
                            required
                            minLength={10}
                            maxLength={200}
                            value={confirmNewPassword}
                            onChange={(e) => setConfirmNewPassword(e.target.value)}
                            placeholder={ar ? 'تأكيد كلمة المرور الجديدة' : 'Confirm new password'}
                            aria-label={ar ? 'تأكيد كلمة المرور الجديدة' : 'Confirm new password'}
                            className="input-base"
                            dir="ltr"
                        />
                        <button type="submit" disabled={changingPassword} className="btn-primary sm:col-span-3 py-3">
                            {changingPassword
                                ? ar ? 'جاري الحفظ...' : 'Saving...'
                                : ar ? 'تغيير كلمة المرور' : 'Change password'}
                        </button>
                    </form>
                </section>

                {/* Backups + audit */}
                <section className="card p-6 lg:col-span-2">
                    <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                        <h2 className="font-bold text-lg flex items-center gap-2">
                            <History className="w-5 h-5 text-blue" />
                            {ar ? 'النسخ الاحتياطية وسجل العمليات' : 'Backups & activity log'}
                        </h2>
                        <button
                            type="button"
                            disabled={!status?.backups.length || publishing}
                            onClick={() => setConfirmKind('rollback')}
                            className="btn-ghost"
                        >
                            <RotateCcw className="w-4 h-4" />
                            {ar ? 'استرجاع آخر نسخة احتياطية' : 'Restore latest backup'}
                        </button>
                    </div>

                    {status?.backups.length ? (
                        <ul className="text-sm text-muted space-y-1.5 mb-5">
                            {status.backups.slice(0, 5).map((b) => (
                                <li key={b.ts} className="flex justify-between gap-3">
                                    <span>{new Date(b.ts).toLocaleString()}</span>
                                    <span>{b.count} {ar ? 'منتج' : 'products'}</span>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="text-sm text-muted mb-5">
                            {ar ? 'لسه مفيش نسخ احتياطية — أول نسخة هتتاخد قبل أول تحديث إكسل.' : 'No backups yet.'}
                        </p>
                    )}

                    {status?.audit.length ? (
                        <ul className="text-sm space-y-2 border-t border-line pt-4">
                            {status.audit.slice(0, 10).map((entry, i) => (
                                <li key={`${entry.ts}-${i}`} className="flex flex-wrap gap-x-3 gap-y-0.5">
                                    <span className="text-muted text-xs pt-0.5">{new Date(entry.ts).toLocaleString()}</span>
                                    <span className="font-semibold">{entry.action}</span>
                                    {entry.detail && <span className="text-muted" dir="auto">{entry.detail}</span>}
                                </li>
                            ))}
                        </ul>
                    ) : null}
                </section>
            </div>

            <AddDeviceModal
                isOpen={showAddModal}
                onClose={() => setShowAddModal(false)}
                onSuccess={(msg) => { showToast(msg, 'success'); refreshStatus(); refreshPreview(); }}
                onError={(msg) => showToast(msg, 'error')}
                productToEdit={null}
            />

            {/* Confirm dialog: exact text before any Facebook publish / rollback */}
            {confirmKind && (
                <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-navy/40 backdrop-blur-sm" role="dialog" aria-modal="true">
                    <div className="card w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
                        <div className="flex items-start justify-between mb-4">
                            <h2 className="font-bold text-lg">
                                {confirmKind === 'post' && (ar ? 'تأكيد نشر المنشور' : 'Confirm post')}
                                {confirmKind === 'reel' && (ar ? 'تأكيد نشر الريل' : 'Confirm reel')}
                                {confirmKind === 'rollback' && (ar ? 'تأكيد الاسترجاع' : 'Confirm rollback')}
                            </h2>
                            <button
                                type="button"
                                onClick={() => setConfirmKind(null)}
                                aria-label={ar ? 'إلغاء' : 'Cancel'}
                                className="p-1.5 text-muted hover:text-ink"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {confirmKind === 'rollback' ? (
                            <p className="text-sm text-muted leading-relaxed mb-6">
                                {ar
                                    ? `هنرجع الكتالوج لآخر نسخة احتياطية (${status?.backups[0] ? new Date(status.backups[0].ts).toLocaleString() : ''} — ${status?.backups[0]?.count ?? 0} منتج). الحالة الحالية هتتاخد لها نسخة احتياطية الأول، فتقدر ترجع تاني.`
                                    : 'Restore the latest backup? Current state is backed up first.'}
                            </p>
                        ) : (
                            <>
                                <p className="text-sm text-muted mb-3">
                                    {confirmKind === 'reel'
                                        ? ar
                                            ? 'ده نص الريل بالظبط. الريل هيتولد في المتصفح (~15 ثانية) وبعدين يترفع لصفحة Hi-sense MG.'
                                            : 'Exact reel caption. The reel is generated in your browser (~15s) then uploaded.'
                                        : ar
                                          ? 'ده نص المنشور بالظبط زي ما هيتنشر على صفحة Hi-sense MG مع صورة الكتالوج. تقدر تعدل قبل النشر.'
                                          : 'Exact post text, published with the catalog image. You can edit before posting.'}
                                </p>
                                <textarea
                                    value={confirmText || confirmDefaultText}
                                    onChange={(e) => setConfirmText(e.target.value)}
                                    rows={12}
                                    maxLength={2000}
                                    dir="auto"
                                    aria-label={ar ? 'نص النشر' : 'Publish text'}
                                    className="input-base leading-relaxed mb-4"
                                />
                                {duplicateKind === confirmKind && (
                                    <p className="flex items-center gap-2 text-sm text-amber-700 bg-amber-500/10 border border-amber-500/25 rounded-lg px-3.5 py-2.5 mb-4">
                                        <AlertTriangle className="w-4 h-4 shrink-0" />
                                        {ar
                                            ? 'نفس الكتالوج اتنشر من أقل من ساعة. دوس "انشر برضه" لو متأكد.'
                                            : 'Identical catalog published within the last hour.'}
                                    </p>
                                )}
                            </>
                        )}

                        {progressMsg && <p className="text-sm text-blue mb-4">{progressMsg}</p>}

                        <div className="flex gap-3">
                            <button type="button" onClick={() => setConfirmKind(null)} disabled={publishing} className="btn-ghost flex-1">
                                {ar ? 'إلغاء' : 'Cancel'}
                            </button>
                            {confirmKind === 'rollback' ? (
                                <button type="button" onClick={handleRollback} disabled={publishing} className="btn-primary flex-1">
                                    {publishing ? (ar ? 'جاري الاسترجاع...' : 'Restoring...') : ar ? 'استرجع' : 'Restore'}
                                </button>
                            ) : duplicateKind === confirmKind ? (
                                <button
                                    type="button"
                                    disabled={publishing}
                                    onClick={() => (confirmKind === 'post' ? publishPost(true) : publishReel(true))}
                                    className="btn-primary flex-1"
                                >
                                    {ar ? 'انشر برضه' : 'Publish anyway'}
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    disabled={publishing}
                                    onClick={() => (confirmKind === 'post' ? publishPost(false) : publishReel(false))}
                                    className="btn-primary flex-1"
                                >
                                    {publishing
                                        ? ar ? 'جاري النشر...' : 'Publishing...'
                                        : confirmKind === 'post'
                                          ? ar ? 'انشر المنشور' : 'Publish post'
                                          : ar ? 'ولد وانشر الريل' : 'Generate & publish'}
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}

            <ClientPostGenerator ref={postGenRef} onProgress={setProgressMsg} />
            <Toast
                message={toast.message}
                type={toast.type}
                visible={toast.visible}
                onClose={() => setToast((prev) => ({ ...prev, visible: false }))}
            />
        </div>
    );
}
