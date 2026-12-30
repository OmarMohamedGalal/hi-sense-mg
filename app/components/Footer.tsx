"use client";

import React from 'react';
import Link from 'next/link';
import { MapPin, Phone, Facebook, MessageCircle } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { FB_URL, STORE_PHONE_DISPLAY, STORE_PHONE_TEL, WHATSAPP_URL } from '../lib/site';

export default function Footer() {
    const { t } = useLanguage();
    return (
        <footer className="border-t border-line bg-surface/50 mt-16">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 sm:grid-cols-3 gap-8">
                <div>
                    <div className="flex items-center gap-2.5 mb-3">
                        <span className="w-8 h-8 rounded-lg bg-mint text-bg font-black flex items-center justify-center">H</span>
                        <span className="font-bold">
                            Hi-sense <span className="text-mint">MG</span>
                        </span>
                    </div>
                    <p className="text-sm text-muted leading-relaxed max-w-xs">{t('footerDesc')}</p>
                </div>

                <div>
                    <h3 className="text-xs font-bold text-muted uppercase tracking-widest mb-4">{t('footerBrowse')}</h3>
                    <ul className="space-y-2 text-sm">
                        <li><Link href="/laptops" className="text-muted hover:text-mint transition-colors">{t('laptops')}</Link></li>
                        <li><Link href="/pcs" className="text-muted hover:text-mint transition-colors">{t('pcs')}</Link></li>
                        <li><Link href="/contact" className="text-muted hover:text-mint transition-colors">{t('contact')}</Link></li>
                    </ul>
                </div>

                <div>
                    <h3 className="text-xs font-bold text-muted uppercase tracking-widest mb-4">{t('footerContact')}</h3>
                    <ul className="space-y-2.5 text-sm text-muted">
                        <li className="flex items-start gap-2">
                            <MapPin className="w-4 h-4 text-blue mt-0.5 shrink-0" />
                            <span>{t('address')}</span>
                        </li>
                        <li className="flex items-center gap-2">
                            <Phone className="w-4 h-4 text-blue shrink-0" />
                            <a href={STORE_PHONE_TEL} className="hover:text-mint transition-colors" dir="ltr">
                                {STORE_PHONE_DISPLAY}
                            </a>
                        </li>
                    </ul>
                    <div className="flex gap-2 mt-4">
                        <a
                            href={FB_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-blue/15 text-blue text-sm font-semibold hover:bg-blue/25 transition-colors"
                        >
                            <Facebook className="w-4 h-4" />
                            {t('visitFacebook')}
                        </a>
                        <a
                            href={WHATSAPP_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label="WhatsApp"
                            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-mint/10 text-mint text-sm font-semibold hover:bg-mint/20 transition-colors"
                        >
                            <MessageCircle className="w-4 h-4" />
                            {t('whatsapp')}
                        </a>
                    </div>
                </div>
            </div>
            <div className="border-t border-line">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 text-xs text-muted">{t('copyright')}</div>
            </div>
        </footer>
    );
}
