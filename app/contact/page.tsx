"use client";

import React from 'react';
import { Phone, MapPin, MessageCircle, Facebook, Navigation } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { FB_URL } from '../lib/site';

const CONTACTS = [
    { nameKey: 'mohamedGalal', roleKey: 'generalManager', phone: '+20 100 586 2727', tel: '+201005862727', whatsapp: '201005862727' },
    { nameKey: 'phone1', roleKey: null, phone: '+20 11 14576255', tel: '+201114576255', whatsapp: null },
    { nameKey: 'phone2', roleKey: null, phone: '+20 12 24576255', tel: '+201224576255', whatsapp: '201224576255' },
    { nameKey: 'karem', roleKey: null, phone: '+20 10 33535638', tel: '+201033535638', whatsapp: '201033535638' },
    { nameKey: 'mallPhone', roleKey: null, phone: '0222571760', tel: '0222571760', whatsapp: null },
] as const;

export default function ContactPage() {
    const { t, language } = useLanguage();
    const ar = language === 'ar';

    return (
        <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-12 pb-8">
            <div className="text-center mb-10">
                <h1 className="text-4xl font-extrabold">{t('contact')}</h1>
                <p className="text-muted mt-3 max-w-xl mx-auto">{t('contactSubtitle')}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-4">
                    {CONTACTS.map((c) => (
                        <div key={c.tel} className="card p-5 flex items-center gap-4">
                            <span className="p-3 rounded-xl bg-mint/10 text-mint shrink-0">
                                <Phone className="w-5 h-5" />
                            </span>
                            <div className="flex-grow min-w-0">
                                <div className="font-bold">
                                    {t(c.nameKey)}
                                    {c.roleKey && <span className="text-muted text-sm font-medium"> · {t(c.roleKey)}</span>}
                                </div>
                                <a href={`tel:${c.tel}`} dir="ltr" className="text-muted hover:text-mint transition-colors text-sm">
                                    {c.phone}
                                </a>
                            </div>
                            {c.whatsapp && (
                                <a
                                    href={`https://wa.me/${c.whatsapp}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label={`WhatsApp ${t(c.nameKey)}`}
                                    className="p-2.5 rounded-lg bg-mint/10 text-mint hover:bg-mint/20 transition-colors shrink-0"
                                >
                                    <MessageCircle className="w-5 h-5" />
                                </a>
                            )}
                        </div>
                    ))}
                </div>

                <div className="space-y-4">
                    <div className="card p-6">
                        <div className="flex items-start gap-4">
                            <span className="p-3 rounded-xl bg-blue/10 text-blue shrink-0">
                                <MapPin className="w-5 h-5" />
                            </span>
                            <div>
                                <h2 className="font-bold mb-1">{t('location')}</h2>
                                <p className="text-muted text-sm leading-relaxed">{t('address')}</p>
                            </div>
                        </div>
                        <a
                            href="https://www.google.com/maps/search/?api=1&query=50+El-Khalifa+El-Maamoun+Heliopolis+Cairo"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn-ghost w-full mt-5"
                        >
                            <Navigation className="w-4 h-4 text-blue" />
                            {ar ? 'افتح في خرائط جوجل' : 'Open in Google Maps'}
                        </a>
                    </div>

                    <div className="card p-6">
                        <h2 className="font-bold mb-1">{t('followUs')}</h2>
                        <p className="text-muted text-sm leading-relaxed mb-5">{t('footerSocialDesc')}</p>
                        <a
                            href={FB_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue/15 text-blue text-sm font-semibold hover:bg-blue/25 transition-colors"
                        >
                            <Facebook className="w-4 h-4" />
                            {t('visitFacebook')}
                        </a>
                    </div>
                </div>
            </div>
        </div>
    );
}
