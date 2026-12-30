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
import { generateCatalogPostText, featuredProducts, FEATURED_LAPTOP_COUNT } from '../lib/post-text';
import { generateProductPostPng, generateProductPostJpeg } from '../lib/product-post-image';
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


/**
 * Calm mall-style ambient music generated live with WebAudio — no audio
 * file, nothing copyrighted. Soft triangle-oscillator pads (slow
 * attack/release through a lowpass) over a Cmaj7–Am7–Fmaj7–G6 progression,
 * a gentle sine arpeggio on top, low volume (~-18dB), faded in/out.
 * Returns a MediaStream track to mix into the reel recording, or null if
 * WebAudio is unavailable (reel then records silently).
 */
function startAmbientMusic(durationSec: number): { track: MediaStreamTrack; stop: () => void } | null {
    try {
        const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtor) return null;
        const ctx = new AudioCtor();
        void ctx.resume();
        const destination = ctx.createMediaStreamDestination();
        const master = ctx.createGain();
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 1400;
        filter.Q.value = 0.4;
        master.connect(filter);
        filter.connect(destination);
        const t0 = ctx.currentTime + 0.05;
        const peak = 0.12; // ~-18dB
        master.gain.setValueAtTime(0, t0);
        master.gain.linearRampToValueAtTime(peak, t0 + 1.5);
        master.gain.setValueAtTime(peak, t0 + Math.max(1.5, durationSec - 2));
        master.gain.linearRampToValueAtTime(0, t0 + durationSec);

        // Cmaj7, Am7, Fmaj7, G6 (Hz)
        const chords: number[][] = [
            [130.81, 261.63, 329.63, 392.0, 493.88],
            [110.0, 220.0, 261.63, 329.63, 392.0],
            [87.31, 174.61, 220.0, 261.63, 329.63],
            [98.0, 196.0, 246.94, 293.66, 329.63],
        ];
        const chordSec = durationSec / chords.length;
        chords.forEach((chord, ci) => {
            const start = t0 + ci * chordSec;
            chord.forEach((freq, ni) => {
                // Pad note (root quieter, like a soft bass)
                const osc = ctx.createOscillator();
                osc.type = ni === 0 ? 'sine' : 'triangle';
                osc.frequency.value = freq;
                const gain = ctx.createGain();
                const level = ni === 0 ? 0.35 : 0.16;
                gain.gain.setValueAtTime(0, start);
                gain.gain.linearRampToValueAtTime(level, start + 1.4);
                gain.gain.setValueAtTime(level, start + chordSec - 1.2);
                gain.gain.linearRampToValueAtTime(0, start + chordSec + 0.4);
                osc.connect(gain);
                gain.connect(master);
                osc.start(start);
                osc.stop(start + chordSec + 0.5);
                // Gentle arpeggio sparkle, one octave up, staggered
                if (ni > 0) {
                    const arp = ctx.createOscillator();
                    arp.type = 'sine';
                    arp.frequency.value = freq * 2;
                    const arpGain = ctx.createGain();
                    const arpStart = start + 0.4 + (ni - 1) * 0.85;
                    arpGain.gain.setValueAtTime(0, arpStart);
                    arpGain.gain.linearRampToValueAtTime(0.07, arpStart + 0.08);
                    arpGain.gain.exponentialRampToValueAtTime(0.0001, arpStart + 1.9);
                    arp.connect(arpGain);
                    arpGain.connect(master);
                    arp.start(arpStart);
                    arp.stop(arpStart + 2);
                }
            });
        });

        const track = destination.stream.getAudioTracks()[0];
        if (!track) {
            void ctx.close();
            return null;
        }
        return {
            track,
            stop: () => {
                window.setTimeout(() => void ctx.close().catch(() => undefined), 300);
            },
        };
    } catch {
        return null;
    }
}

/**
 * Reel compiled from the approved product-post images: intro slide, the top
 * laptops' post images full-frame, outro slide. Same light paper + navy
 * design as the images themselves; Arabic text drawn RTL.
 */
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

    const W = 1080;
    const H = 1920;
    const PAPER = '#FAF9F6';
    const NAVY = '#1E2859';
    const SKY = '#3882F6';
    const MUTED = '#646C80';
    const FONT = `'Segoe UI', Tahoma, Arial, sans-serif`;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas غير متاح في المتصفح');

    const laptops = products.filter((p) => p.category.toLowerCase() === 'laptop');
    const pcs = products.filter((p) => p.category.toLowerCase() === 'pc');
    const top = [...laptops].sort((a, b) => b.price - a.price).slice(0, FEATURED_LAPTOP_COUNT);
    const minLaptop = laptops.length ? Math.min(...laptops.map((p) => p.price)) : 0;

    onProgress('بنجهز صور المنتجات للريل...');
    const loadBitmap = async (blob: Blob): Promise<ImageBitmap | HTMLImageElement> => {
        if (typeof createImageBitmap !== 'undefined') return createImageBitmap(blob);
        const url = URL.createObjectURL(blob);
        try {
            return await new Promise<HTMLImageElement>((resolve, reject) => {
                const img = new Image();
                img.onload = () => resolve(img);
                img.onerror = reject;
                img.src = url;
            });
        } finally {
            URL.revokeObjectURL(url);
        }
    };
    const productImages: (ImageBitmap | HTMLImageElement)[] = [];
    for (const product of top) {
        productImages.push(await loadBitmap(await generateProductPostPng(product)));
    }
    const logo = await new Promise<HTMLImageElement | null>((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = '/logo.png';
    });

    const drawLogo = (centerY: number, width: number) => {
        if (!logo) return;
        const height = (logo.naturalHeight / logo.naturalWidth) * width;
        ctx.drawImage(logo, (W - width) / 2, centerY - height / 2, width, height);
    };
    const drawBase = () => {
        ctx.fillStyle = PAPER;
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = NAVY;
        ctx.fillRect(0, 0, W, 14);
    };
    const fade = (progress: number) => Math.max(0, Math.min(1, progress * 5, (1 - progress) * 5));

    const drawIntro = (progress: number) => {
        drawBase();
        ctx.globalAlpha = fade(progress);
        drawLogo(560, 720);
        ctx.textAlign = 'center';
        ctx.direction = 'rtl';
        ctx.fillStyle = NAVY;
        ctx.font = `800 72px ${FONT}`;
        ctx.fillText('المتوفر دلوقتي في Hi-sense MG', W / 2, 980);
        ctx.fillStyle = MUTED;
        ctx.font = `600 52px ${FONT}`;
        ctx.fillText(`${laptops.length} لابتوب · ${pcs.length} قطعة كمبيوتر`, W / 2, 1080);
        if (minLaptop) {
            ctx.fillStyle = SKY;
            ctx.font = `800 56px ${FONT}`;
            ctx.fillText(`اللابتوبات بتبدأ من ${formatPrice(minLaptop)} جنيه`, W / 2, 1200);
        }
        ctx.globalAlpha = 1;
    };

    const drawProduct = (index: number, progress: number) => {
        drawBase();
        const img = productImages[index];
        const scale = 0.97 + 0.03 * progress;
        const imgW = 960 * scale;
        const imgH = imgW * (1350 / 1080);
        const x = (W - imgW) / 2;
        const y = (H - imgH) / 2 - 40;
        ctx.globalAlpha = fade(progress);
        ctx.save();
        ctx.shadowColor = 'rgba(30,40,89,0.18)';
        ctx.shadowBlur = 48;
        ctx.shadowOffsetY = 18;
        ctx.beginPath();
        ctx.roundRect(x, y, imgW, imgH, 36);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.clip();
        ctx.drawImage(img, x, y, imgW, imgH);
        ctx.restore();
        ctx.globalAlpha = 1;
        // Counter + progress bar
        ctx.direction = 'ltr';
        ctx.textAlign = 'center';
        ctx.fillStyle = MUTED;
        ctx.font = `700 40px ${FONT}`;
        ctx.fillText(`${index + 1} / ${productImages.length}`, W / 2, H - 150);
        ctx.fillStyle = '#E4E2DC';
        ctx.beginPath();
        ctx.roundRect(90, H - 110, W - 180, 10, 5);
        ctx.fill();
        ctx.fillStyle = NAVY;
        ctx.beginPath();
        ctx.roundRect(90, H - 110, ((W - 180) * (index + progress)) / productImages.length, 10, 5);
        ctx.fill();
    };

    const drawOutro = (progress: number) => {
        drawBase();
        ctx.globalAlpha = fade(progress);
        drawLogo(520, 720);
        ctx.textAlign = 'center';
        ctx.direction = 'rtl';
        ctx.fillStyle = NAVY;
        ctx.font = `800 64px ${FONT}`;
        ctx.fillText('شوف كل المنتجات والأسعار', W / 2, 940);
        ctx.direction = 'ltr';
        ctx.fillStyle = SKY;
        ctx.font = `800 58px ${FONT}`;
        ctx.fillText('hi-sense-mg.vercel.app', W / 2, 1050);
        ctx.fillText('+20 100 586 2727', W / 2, 1150);
        ctx.direction = 'rtl';
        ctx.fillStyle = MUTED;
        ctx.font = `600 50px ${FONT}`;
        ctx.fillText('مصر الجديدة، القاهرة', W / 2, 1260);
        ctx.globalAlpha = 1;
    };

    type Slide = { ms: number; draw: (progress: number) => void };
    const slides: Slide[] = [
        { ms: 2200, draw: drawIntro },
        ...productImages.map((_, i) => ({ ms: 2200, draw: (progress: number) => drawProduct(i, progress) })),
        { ms: 2400, draw: drawOutro },
    ];
    const totalMs = slides.reduce((sum, s) => sum + s.ms, 0);

    const videoStream = canvas.captureStream(30);
    const music = startAmbientMusic(totalMs / 1000);
    const stream = new MediaStream([
        ...videoStream.getVideoTracks(),
        ...(music ? [music.track] : []),
    ]);
    // ~17.8s at 1.4Mbps video + quiet audio stays under the 4MB upload limit.
    const recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: 1_350_000,
        audioBitsPerSecond: 64_000,
    });
    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
    };
    const stopped = new Promise<void>((resolve) => {
        recorder.onstop = () => resolve();
    });

    recorder.start(250);
    const start = performance.now();
    await new Promise<void>((resolve) => {
        let done = false;
        const frame = (now: number) => {
            if (done) return;
            const elapsed = now - start;
            if (elapsed >= totalMs) {
                done = true;
                resolve();
                return;
            }
            let acc = 0;
            for (const slide of slides) {
                if (elapsed < acc + slide.ms) {
                    slide.draw((elapsed - acc) / slide.ms);
                    break;
                }
                acc += slide.ms;
            }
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
    music?.stop();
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
    const [postImages, setPostImages] = useState<{ url: string; blob: Blob; model: string }[]>([]);
    const [generatingPostImages, setGeneratingPostImages] = useState(false);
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

    const clearPostImages = useCallback(() => {
        setPostImages((prev) => {
            prev.forEach((img) => URL.revokeObjectURL(img.url));
            return [];
        });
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
        if (kind !== 'post') return;
        // Generate the featured products' post images so Omar sees exactly
        // what will be attached under the caption before publishing.
        clearPostImages();
        setGeneratingPostImages(true);
        setProgressMsg(ar ? 'بنجهز صور المنتجات...' : 'Preparing product images...');
        try {
            const res = await fetch('/api/products');
            if (!res.ok) throw new Error('Could not load products');
            const products: StoreProduct[] = await res.json();
            const featured = featuredProducts(products);
            let images: { url: string; blob: Blob; model: string }[] = [];
            for (const product of featured) {
                const blob = await generateProductPostJpeg(product, 0.85);
                images.push({ url: URL.createObjectURL(blob), blob, model: product.model });
            }
            const MAX_TOTAL = 3.6 * 1024 * 1024;
            if (images.reduce((sum, img) => sum + img.blob.size, 0) > MAX_TOTAL) {
                images.forEach((img) => URL.revokeObjectURL(img.url));
                images = [];
                for (const product of featured) {
                    const blob = await generateProductPostJpeg(product, 0.8, 0.75);
                    images.push({ url: URL.createObjectURL(blob), blob, model: product.model });
                }
            }
            setPostImages(images);
        } catch (err) {
            showToast(
                err instanceof Error ? err.message : ar ? 'تعذر تجهيز صور المنتجات' : 'Could not prepare product images',
                'error'
            );
        } finally {
            setGeneratingPostImages(false);
            setProgressMsg('');
        }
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
                await openConfirm('post');
            }
        } catch (err) {
            showToast(err instanceof Error ? err.message : 'Upload failed', 'error');
        } finally {
            setUploading(false);
        }
    };

    const publishPost = async (force = false) => {
        if (postImages.length === 0) {
            showToast(ar ? 'صور المنتجات لسه بتتجهز، استنى لحظة.' : 'Product images are still preparing.', 'error');
            return;
        }
        setPublishing(true);
        setProgressMsg(ar ? 'بننشر المنشور بصور المنتجات على فيسبوك...' : 'Publishing post with product images...');
        try {
            const formData = new FormData();
            formData.set('caption', confirmText || confirmDefaultText);
            formData.set('force', String(force));
            postImages.forEach((img, i) => formData.append('images', img.blob, `hi-sense-product-${i + 1}.jpg`));
            const res = await fetch('/api/admin/facebook/post', {
                method: 'POST',
                body: formData,
                signal: AbortSignal.timeout(90000),
            });
            const data = await res.json().catch(() => ({}));
            if (res.status === 409) {
                setDuplicateKind('post');
                throw new Error(ar ? 'نفس الكتالوج اتنشر من أقل من ساعة.' : data.error);
            }
            if (!res.ok) throw new Error(data.error || `Publish failed (HTTP ${res.status})`);
            setFbResult({ url: data.url, kind: data.kind });
            setDuplicateKind(null);
            setConfirmKind(null);
            clearPostImages();
            showToast(
                ar ? `اتنشر المنشور بـ${data.imageCount || postImages.length} صورة منتج على فيسبوك` : 'Post published',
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
                                ? 'مربوط بصفحة Hi-sense MG. المنشور بيتنشر بنص الكتالوج وتحته صور المنتجات المميزة (أغلى 6 لابتوبات و4 قطع كمبيوتر) بنفس تصميم صورة المنتج الواحد، والريل بيتركب من نفس الصور. اختار كل مرة: منشور، ريل، أو الاتنين — وهنوريك النص والصور بالظبط قبل النشر.'
                                : 'Connected to the Hi-sense MG page. The post carries the catalog caption with featured product images attached; the reel is compiled from the same images. You confirm the exact text and images first.'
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
                                onClick={() => { setConfirmKind(null); clearPostImages(); }}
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
                                            ? 'ده نص الريل بالظبط. الريل بيتركب من صور المنتجات المميزة بنفس تصميم المنشورات (~18 ثانية) وبعدين يترفع لصفحة Hi-sense MG.'
                                            : 'Exact reel caption. The reel is compiled from the featured product images (~18s) then uploaded.'
                                        : ar
                                          ? 'ده نص المنشور بالظبط زي ما هيتنشر على صفحة Hi-sense MG، وتحت النص صور المنتجات المميزة اللي هتتنشر معاه. تقدر تعدل النص قبل النشر.'
                                          : 'Exact post text, published with the featured product images below. You can edit before posting.'}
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
                                {confirmKind === 'post' && (
                                    <div className="mb-4">
                                        <div className="text-xs font-bold text-muted uppercase tracking-wide mb-2">
                                            {generatingPostImages
                                                ? ar ? 'بنجهز صور المنتجات...' : 'Preparing product images...'
                                                : ar ? `صور المنتجات اللي هتتنشر مع المنشور (${postImages.length})` : `Product images attached (${postImages.length})`}
                                        </div>
                                        <div className="grid grid-cols-5 gap-2">
                                            {postImages.map((img) => (
                                                // eslint-disable-next-line @next/next/no-img-element
                                                <img
                                                    key={img.url}
                                                    src={img.url}
                                                    alt={img.model}
                                                    title={img.model}
                                                    className="w-full aspect-[4/5] object-cover rounded-lg border border-line"
                                                />
                                            ))}
                                        </div>
                                    </div>
                                )}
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
                            <button type="button" onClick={() => { setConfirmKind(null); clearPostImages(); }} disabled={publishing} className="btn-ghost flex-1">
                                {ar ? 'إلغاء' : 'Cancel'}
                            </button>
                            {confirmKind === 'rollback' ? (
                                <button type="button" onClick={handleRollback} disabled={publishing} className="btn-primary flex-1">
                                    {publishing ? (ar ? 'جاري الاسترجاع...' : 'Restoring...') : ar ? 'استرجع' : 'Restore'}
                                </button>
                            ) : duplicateKind === confirmKind ? (
                                <button
                                    type="button"
                                    disabled={publishing || (confirmKind === 'post' && generatingPostImages)}
                                    onClick={() => (confirmKind === 'post' ? publishPost(true) : publishReel(true))}
                                    className="btn-primary flex-1"
                                >
                                    {ar ? 'انشر برضه' : 'Publish anyway'}
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    disabled={publishing || (confirmKind === 'post' && (generatingPostImages || postImages.length === 0))}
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
