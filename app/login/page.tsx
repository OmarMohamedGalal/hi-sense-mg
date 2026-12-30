"use client";

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Mail, Lock, Eye, EyeOff } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
    const { t, language } = useLanguage();
    const { login } = useAuth();
    const router = useRouter();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const ar = language === 'ar';

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setSubmitting(true);
        const result = await login(email.trim(), password);
        setSubmitting(false);
        if (result.success) {
            router.push('/admin');
            router.refresh();
        } else {
            setError(
                ar
                    ? 'الإيميل أو كلمة المرور غلط. حاول تاني.'
                    : result.error || 'Invalid email or password'
            );
        }
    };

    return (
        <div className="max-w-md mx-auto px-4 pt-16 pb-16">
            <div className="card p-8">
                <div className="text-center mb-7">
                    <span className="inline-flex w-12 h-12 rounded-2xl bg-mint text-bg font-black text-2xl items-center justify-center mb-4">
                        H
                    </span>
                    <h1 className="text-2xl font-extrabold">{t('welcomeBack')}</h1>
                    <p className="text-sm text-muted mt-1">{t('signInDesc')}</p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label htmlFor="login-email" className="block text-sm font-medium text-muted mb-1.5">
                            Email
                        </label>
                        <div className="relative">
                            <Mail className="w-4 h-4 absolute start-3.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
                            <input
                                id="login-email"
                                type="email"
                                autoComplete="email"
                                required
                                maxLength={254}
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className="input-base ps-10"
                                dir="ltr"
                                placeholder="admin@example.com"
                            />
                        </div>
                    </div>
                    <div>
                        <label htmlFor="login-password" className="block text-sm font-medium text-muted mb-1.5">
                            {ar ? 'كلمة المرور' : 'Password'}
                        </label>
                        <div className="relative">
                            <Lock className="w-4 h-4 absolute start-3.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
                            <input
                                id="login-password"
                                type={showPassword ? 'text' : 'password'}
                                autoComplete="current-password"
                                required
                                maxLength={200}
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="input-base ps-10 pe-11"
                                dir="ltr"
                                placeholder={t('passwordPlaceholder')}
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

                    {error && (
                        <p role="alert" className="text-sm text-red-400 bg-red-500/10 border border-red-500/25 rounded-lg px-3.5 py-2.5">
                            {error}
                        </p>
                    )}

                    <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
                        {submitting ? t('loading') : t('login')}
                    </button>
                </form>
            </div>
        </div>
    );
}
