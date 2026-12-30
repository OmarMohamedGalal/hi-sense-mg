"use client";

import CatalogGrid from '../components/CatalogGrid';
import { useLanguage } from '../context/LanguageContext';

export default function PCsPage() {
    const { t } = useLanguage();
    return (
        <div className="pt-8">
            <CatalogGrid title={t('pcs')} category="PC" showSubcategories />
        </div>
    );
}
