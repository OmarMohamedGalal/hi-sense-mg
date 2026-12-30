"use client";

import CatalogGrid from './CatalogGrid';

export default function ProductFilterableGrid({ title }: { title: string }) {
    return <CatalogGrid title={title} category="Laptop" />;
}
