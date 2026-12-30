"use client";

import CatalogGrid from '../components/CatalogGrid';
import { useLanguage } from '../context/LanguageContext';

export default function LaptopsPage() {
    const { t } = useLanguage();
    return (
        <div className="pt-8">
            <CatalogGrid title={t('laptops')} category="Laptop" />
        </div>
    );
}
