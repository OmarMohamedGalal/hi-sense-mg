"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { KeyRound, Lock, Eye, EyeOff, CheckCircle2 } from 'lucide-react';

/**
 * One-time admin password reset page. Works only while ADMIN_RESET_TOKEN
 * is set in the environment; the token is burned after first use.
 */
export default function AdminResetPage() {
    const [token, setToken] = useState('');
    const [password, setPassword] = useState('');
    const [confirm, setConfirm] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [done, setDone] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        if (password.length < 10) {
            setError('كلمة المرور الجديدة لازم تكون 10 حروف على الأقل.');
            return;
        }
        if (password !== confirm) {
            setError('كلمتا المرور مش زي بعض.');
            return;
        }
        setSubmitting(true);
        try {
            const res = await fetch('/api/admin/reset-password', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ token: token.trim(), password }),
            });
            const data = await res.json().catch(() => ({}));
            if (res.ok && data.success) {
                setDone(true);
                setToken('');
                setPassword('');
                setConfirm('');
            } else {
                setError('معرفناش نعيد تعيين كلمة المرور. اتأكد من التوكن وحاول تاني.');
            }
        } catch {
            setError('مشكلة في الاتصال. حاول تاني.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="max-w-md mx-auto px-4 pt-16 pb-16">
            <div className="card p-8">
                <div className="text-center mb-7">
                    <Image src="/logo.png" alt="Hi-sense MG" width={1016} height={366} priority className="h-16 w-auto mx-auto mb-4" />
                    <h1 className="text-2xl font-extrabold">إعادة تعيين كلمة سر الأدمن</h1>
                    <p className="text-sm text-muted mt-1">
                        الصق توكن إعادة التعيين واختار كلمة مرور جديدة. التوكن بيشتغل مرة واحدة بس.
                    </p>
                </div>

                {done ? (
                    <div className="text-center">
                        <span className="inline-flex p-3 rounded-2xl bg-green-500/10 text-green-600 mb-4">
                            <CheckCircle2 className="w-7 h-7" />
                        </span>
                        <p className="font-bold mb-2">اتغيرت كلمة المرور بنجاح</p>
                        <p className="text-sm text-muted mb-6">
                            سجل دخولك دلوقتي بالإيميل admin@hisense.com وكلمة المرور الجديدة.
                        </p>
                        <Link href="/login?next=%2Fadmin" className="btn-primary w-full">
                            تسجيل الدخول
                        </Link>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div>
                            <label htmlFor="reset-token" className="block text-sm font-medium text-muted mb-1.5">
                                توكن إعادة التعيين
                            </label>
                            <div className="relative">
                                <KeyRound className="w-4 h-4 absolute start-3.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
                                <input
                                    id="reset-token"
                                    type="password"
                                    autoComplete="off"
                                    required
                                    maxLength={500}
                                    value={token}
                                    onChange={(e) => setToken(e.target.value)}
                                    className="input-base ps-10"
                                    dir="ltr"
                                    placeholder="Reset token"
                                />
                            </div>
                        </div>

                        <div>
                            <label htmlFor="reset-password" className="block text-sm font-medium text-muted mb-1.5">
                                كلمة المرور الجديدة
                            </label>
                            <div className="relative">
                                <Lock className="w-4 h-4 absolute start-3.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
                                <input
                                    id="reset-password"
                                    type={showPassword ? 'text' : 'password'}
                                    autoComplete="new-password"
                                    required
                                    minLength={10}
                                    maxLength={200}
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className="input-base ps-10 pe-11"
                                    dir="ltr"
                                    placeholder="على الأقل 10 حروف"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword((v) => !v)}
                                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                                    className="absolute end-2 top-1/2 -translate-y-1/2 p-1.5 text-muted hover:text-ink"
                                >
                                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                            </div>
                        </div>

                        <div>
                            <label htmlFor="reset-confirm" className="block text-sm font-medium text-muted mb-1.5">
                                تأكيد كلمة المرور
                            </label>
                            <div className="relative">
                                <Lock className="w-4 h-4 absolute start-3.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
                                <input
                                    id="reset-confirm"
                                    type={showPassword ? 'text' : 'password'}
                                    autoComplete="new-password"
                                    required
                                    minLength={10}
                                    maxLength={200}
                                    value={confirm}
                                    onChange={(e) => setConfirm(e.target.value)}
                                    className="input-base ps-10"
                                    dir="ltr"
                                    placeholder="أعد كتابة كلمة المرور"
                                />
                            </div>
                        </div>

                        {error && (
                            <p role="alert" className="text-sm text-red-600 bg-red-500/10 border border-red-500/25 rounded-lg px-3.5 py-2.5">
                                {error}
                            </p>
                        )}

                        <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
                            {submitting ? 'جاري الحفظ...' : 'تعيين كلمة المرور الجديدة'}
                        </button>
                    </form>
                )}
            </div>
        </div>
    );
}
