"use client";

import CatalogGrid from './CatalogGrid';

export default function PCFilterableGrid({ title }: { title: string }) {
    return <CatalogGrid title={title} category="PC" showSubcategories />;
}
