"use client";

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import { User, Mail, Phone, Lock, Eye, EyeOff } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';

function safeNext(raw: string | null): string {
    return raw && raw.startsWith('/') && !raw.startsWith('//') ? raw : '/';
}

function RegisterForm() {
    const { t, language } = useLanguage();
    const { register, login } = useAuth();
    const router = useRouter();
    const searchParams = useSearchParams();
    const next = safeNext(searchParams.get('next'));
    const ar = language === 'ar';

    const [username, setUsername] = useState('');
    const [email, setEmail] = useState('');
    const [phone, setPhone] = useState('');
    const [password, setPassword] = useState('');
    const [confirm, setConfirm] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        if (password.length < 8) {
            setError(t('passwordMin8'));
            return;
        }
        if (password !== confirm) {
            setError(t('passwordsMismatch'));
            return;
        }
        setSubmitting(true);
        const cleanPhone = phone.replace(/[\s()\-]/g, '').replace(/^0020/, '+20');
        const result = await register(username.trim(), email.trim().toLowerCase(), cleanPhone, password);
        if (!result.success) {
            setSubmitting(false);
            const raw = result.error || '';
            const arMsg = raw.includes('already exists')
                ? 'الإيميل ده مسجل قبل كده. جرّب تسجل دخول بدل ما تعمل حساب جديد.'
                : raw.includes('phone')
                    ? 'رقم التليفون مش مظبوط. اكتبه أرقام بس زي 010xxxxxxxx.'
                    : raw.includes('email') || raw.includes('Email')
                        ? 'الإيميل مش مظبوط. اتأكد منه وحاول تاني.'
                        : raw.includes('Username')
                            ? 'الاسم لازم يكون 3 حروف على الأقل.'
                            : raw.includes('Password')
                                ? 'كلمة السر لازم تكون 8 حروف على الأقل.'
                                : 'معرفناش نعمل الحساب. اتأكد من البيانات وحاول تاني.';
            setError(ar ? arMsg : raw || 'Registration failed.');
            return;
        }
        // Log straight in and go back to where the user was headed.
        const loginResult = await login(email.trim(), password);
        setSubmitting(false);
        router.push(loginResult.success ? next : `/login?next=${encodeURIComponent(next)}`);
        router.refresh();
    };

    const fields = [
        { id: 'reg-name', label: t('fullName'), icon: User, type: 'text', value: username, set: setUsername, placeholder: t('usernamePlaceholder'), autoComplete: 'name', dir: 'auto' as const },
        { id: 'reg-email', label: t('emailField'), icon: Mail, type: 'email', value: email, set: setEmail, placeholder: 'you@example.com', autoComplete: 'email', dir: 'ltr' as const },
        { id: 'reg-phone', label: t('phoneField'), icon: Phone, type: 'tel', value: phone, set: setPhone, placeholder: t('phonePlaceholder'), autoComplete: 'tel', dir: 'ltr' as const },
    ];

    return (
        <div className="max-w-md mx-auto px-4 pt-16 pb-16">
            <div className="card p-8">
                <div className="text-center mb-7">
                    <Image src="/logo.png" alt="Hi-sense MG" width={1016} height={366} priority className="h-16 w-auto mx-auto mb-4" />
                    <h1 className="text-2xl font-extrabold">{t('createAccount')}</h1>
                    <p className="text-sm text-muted mt-1">{t('joinHisense')}</p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                    {fields.map(({ id, label, icon: Icon, type, value, set, placeholder, autoComplete, dir }) => (
                        <div key={id}>
                            <label htmlFor={id} className="block text-sm font-medium text-muted mb-1.5">
                                {label}
                            </label>
                            <div className="relative">
                                <Icon className="w-4 h-4 absolute start-3.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
                                <input
                                    id={id}
                                    type={type}
                                    autoComplete={autoComplete}
                                    required
                                    maxLength={254}
                                    value={value}
                                    onChange={(e) => set(e.target.value)}
                                    className="input-base ps-10"
                                    dir={dir}
                                    placeholder={placeholder}
                                />
                            </div>
                        </div>
                    ))}

                    <div>
                        <label htmlFor="reg-password" className="block text-sm font-medium text-muted mb-1.5">
                            {ar ? 'كلمة المرور' : 'Password'}
                        </label>
                        <div className="relative">
                            <Lock className="w-4 h-4 absolute start-3.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
                            <input
                                id="reg-password"
                                type={showPassword ? 'text' : 'password'}
                                autoComplete="new-password"
                                required
                                minLength={8}
                                maxLength={200}
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="input-base ps-10 pe-11"
                                dir="ltr"
                                placeholder={t('passwordMin8')}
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
                        <label htmlFor="reg-confirm" className="block text-sm font-medium text-muted mb-1.5">
                            {t('confirmPassword')}
                        </label>
                        <div className="relative">
                            <Lock className="w-4 h-4 absolute start-3.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
                            <input
                                id="reg-confirm"
                                type={showPassword ? 'text' : 'password'}
                                autoComplete="new-password"
                                required
                                minLength={8}
                                maxLength={200}
                                value={confirm}
                                onChange={(e) => setConfirm(e.target.value)}
                                className="input-base ps-10"
                                dir="ltr"
                                placeholder={t('confirmPasswordPlaceholder')}
                            />
                        </div>
                    </div>

                    {error && (
                        <p role="alert" className="text-sm text-red-600 bg-red-500/10 border border-red-500/25 rounded-lg px-3.5 py-2.5">
                            {error}
                        </p>
                    )}

                    <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
                        {submitting ? t('loading') : t('register')}
                    </button>
                </form>

                <p className="text-sm text-muted text-center mt-5">
                    {t('alreadyHaveAccount')}{' '}
                    <Link href={`/login?next=${encodeURIComponent(next)}`} className="font-bold text-navy hover:underline">
                        {t('signIn')}
                    </Link>
                </p>
            </div>
        </div>
    );
}

export default function RegisterPage() {
    return (
        <Suspense>
            <RegisterForm />
        </Suspense>
    );
}
