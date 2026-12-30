"use client";

import React from 'react';
import Link from 'next/link';
import { Lock } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

/** Public registration is closed: this is a single-admin store. */
export default function RegisterPage() {
    const { language, t } = useLanguage();
    const ar = language === 'ar';
    return (
        <div className="max-w-md mx-auto px-4 pt-20 pb-16 text-center">
            <div className="card p-8">
                <span className="inline-flex p-3 rounded-2xl bg-mint/10 text-mint mb-4">
                    <Lock className="w-7 h-7" />
                </span>
                <h1 className="text-2xl font-extrabold mb-2">
                    {ar ? 'التسجيل مقفول' : 'Registration is closed'}
                </h1>
                <p className="text-muted text-sm leading-relaxed mb-6">
                    {ar
                        ? 'الموقع ده للعرض والتواصل بس، ومش محتاج حساب عشان تتصفح المنتجات. لو إنت الأدمن، سجل دخولك من هنا.'
                        : 'You do not need an account to browse the catalog. If you are the admin, sign in here.'}
                </p>
                <Link href="/login" className="btn-primary w-full">
                    {t('login')}
                </Link>
            </div>
        </div>
    );
}
