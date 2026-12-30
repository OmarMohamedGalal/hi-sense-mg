"use client";

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { MapPin, Phone, Facebook, MessageCircle } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { FB_URL, STORE_PHONE_DISPLAY, STORE_PHONE_TEL, WHATSAPP_URL } from '../lib/site';

export default function Footer() {
    const { t } = useLanguage();
    return (
        <footer className="bg-navy text-white mt-20">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 sm:grid-cols-3 gap-8">
                <div>
                    <Image src="/logo-white.png" alt="Hi-sense MG" width={1016} height={366} className="h-12 w-auto mb-4" />
                    <p className="text-sm text-white/70 leading-relaxed max-w-xs">{t('footerDesc')}</p>
                </div>

                <div>
                    <h3 className="text-xs font-bold text-white/50 uppercase tracking-widest mb-4">{t('footerBrowse')}</h3>
                    <ul className="space-y-2 text-sm">
                        <li><Link href="/laptops" className="text-white/70 hover:text-white transition-colors">{t('laptops')}</Link></li>
                        <li><Link href="/pcs" className="text-white/70 hover:text-white transition-colors">{t('pcs')}</Link></li>
                        <li><Link href="/contact" className="text-white/70 hover:text-white transition-colors">{t('contact')}</Link></li>
                    </ul>
                </div>

                <div>
                    <h3 className="text-xs font-bold text-white/50 uppercase tracking-widest mb-4">{t('footerContact')}</h3>
                    <ul className="space-y-2.5 text-sm text-white/70">
                        <li className="flex items-start gap-2">
                            <MapPin className="w-4 h-4 text-white/60 mt-0.5 shrink-0" />
                            <span>{t('address')}</span>
                        </li>
                        <li className="flex items-center gap-2">
                            <Phone className="w-4 h-4 text-white/60 shrink-0" />
                            <a href={STORE_PHONE_TEL} className="hover:text-white transition-colors" dir="ltr">
                                {STORE_PHONE_DISPLAY}
                            </a>
                        </li>
                    </ul>
                    <div className="flex gap-2 mt-4">
                        <a
                            href={FB_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 text-white text-sm font-semibold hover:bg-white/20 transition-colors"
                        >
                            <Facebook className="w-4 h-4" />
                            {t('visitFacebook')}
                        </a>
                        <a
                            href={WHATSAPP_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label="WhatsApp"
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 text-white text-sm font-semibold hover:bg-white/20 transition-colors"
                        >
                            <MessageCircle className="w-4 h-4" />
                            {t('whatsapp')}
                        </a>
                    </div>
                </div>
            </div>
            <div className="border-t border-white/10">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 text-xs text-white/50">{t('copyright')}</div>
            </div>
        </footer>
    );
}
