import type { StoreProduct } from './types';
import { buildSpecRows, deviceTypeLabelAr, displayModel } from './product-post';

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://hi-sense-mg.vercel.app';
export const STORE_PHONE = '+20 100 586 2727';
const MAX_POST_CHARS = 900;

export function formatDateAr(date = new Date()): string {
    const d = String(date.getDate()).padStart(2, '0');
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const y = date.getFullYear();
    return `${d}/${m}/${y}`;
}

function price(p: StoreProduct): string {
    return `${Number(p.price).toLocaleString('en-US')} جنيه`;
}

function topByPrice(products: StoreProduct[], count: number): StoreProduct[] {
    return [...products].sort((a, b) => Number(b.price) - Number(a.price)).slice(0, count);
}

/** Featured products shown in the catalog caption AND attached as post images. */
export const FEATURED_LAPTOP_COUNT = 6;
export const FEATURED_PC_COUNT = 4;
export const FEATURED_IMAGE_MAX = 12;

export function featuredProducts(products: StoreProduct[]): StoreProduct[] {
    const laptops = products.filter((p) => p.category.toLowerCase() === 'laptop');
    const pcs = products.filter((p) => p.category.toLowerCase() === 'pc');
    return [
        ...topByPrice(laptops, FEATURED_LAPTOP_COUNT),
        ...topByPrice(pcs, FEATURED_PC_COUNT),
    ].slice(0, FEATURED_IMAGE_MAX);
}

/**
 * Arabic Facebook catalog caption, capped at ~900 chars: real counts, top
 * items with prices, site + phone. No invented claims or fake statistics.
 * The full catalog lives on the site; the post is a highlight reel.
 */
export function generateCatalogPostText(products: StoreProduct[], date = new Date()): string {
    const laptops = products.filter((p) => p.category.toLowerCase() === 'laptop');
    const pcs = products.filter((p) => p.category.toLowerCase() === 'pc');

    const footer = [
        '',
        `🌐 كل المنتجات والأسعار: ${SITE_URL}`,
        `📞 للاستفسار: ${STORE_PHONE}`,
        '📍 مصر الجديدة، القاهرة',
    ];

    const lines: string[] = [
        '🔥 المتوفر دلوقتي في Hi-sense MG',
        `📅 ${formatDateAr(date)}`,
        `💻 ${laptops.length} لابتوب · 🖥️ ${pcs.length} قطعة كمبيوتر`,
        '',
    ];

    const addSection = (title: string, items: StoreProduct[]) => {
        if (items.length === 0) return;
        const sectionLines = [title, ...items.map((p) => `• ${p.model} — ${price(p)}`), ''];
        const candidate = [...lines, ...sectionLines, ...footer].join('\n');
        if (candidate.length <= MAX_POST_CHARS) lines.push(...sectionLines);
    };

    // Try fuller lists first, shrink until it fits.
    for (const [lapCount, pcCount] of [[FEATURED_LAPTOP_COUNT, FEATURED_PC_COUNT], [5, 3], [4, 2], [3, 2], [3, 0]] as const) {
        const snapshot = lines.length;
        addSection('💻 من اللابتوبات المتوفرة:', topByPrice(laptops, lapCount));
        addSection('🖥️ من قطع الكمبيوتر:', topByPrice(pcs, pcCount));
        if (lines.length > snapshot) break;
    }

    lines.push(...footer);
    return lines.join('\n').slice(0, MAX_POST_CHARS);
}

export function generateLaptopPostText(products: StoreProduct[], date = new Date()): string {
    return generateCatalogPostText(products, date);
}

export function generateUpdatePostText(
    comparison: { new: string[]; deleted: string[]; unchanged: string[] },
    allProducts: StoreProduct[],
    date = new Date()
): string {
    const header: string[] = ['🔥 تحديث جديد في Hi-sense MG', `📅 ${formatDateAr(date)}`, ''];
    const newItems = (comparison.new || []).slice(0, 5);
    if (newItems.length > 0) {
        header.push('✅ وصل حديثاً:', ...newItems.map((m) => `• ${m}`), '');
    }
    const catalog = generateCatalogPostText(allProducts, date);
    const combined = [...header, catalog].join('\n');
    return combined.length <= MAX_POST_CHARS ? combined : catalog;
}

export function generateReelCaption(products: StoreProduct[], date = new Date()): string {
    const laptops = products.filter((p) => p.category.toLowerCase() === 'laptop');
    const pcs = products.filter((p) => p.category.toLowerCase() === 'pc');
    const top = topByPrice(laptops, 3);
    const lines = [
        '🎬 جولة سريعة في المتوفر عندنا في Hi-sense MG',
        `💻 ${laptops.length} لابتوب · 🖥️ ${pcs.length} قطعة كمبيوتر`,
        '',
        ...top.map((p) => `• ${p.model} — ${price(p)}`),
        '',
        `🌐 كل المنتجات: ${SITE_URL}`,
        `📞 ${STORE_PHONE}`,
        '📍 مصر الجديدة، القاهرة',
        `#لابتوب #كمبيوتر #مصر_الجديدة #HiSenseMG`,
    ];
    void date;
    return lines.join('\n').slice(0, MAX_POST_CHARS);
}


/** Arabic caption for a single-product photo post (exact text confirmed by admin). */
export function generateProductPostText(product: StoreProduct): string {
    const rows = buildSpecRows(product);
    const lines = [
        `💻 ${displayModel(product)}`,
        `🏷️ ${deviceTypeLabelAr(product)} · ${price(product)}`,
        '',
        '📌 المواصفات:',
        ...rows.map((r) => `• ${r.label}: ${r.value}`),
        '',
        `🌐 شوف كل المنتجات: ${SITE_URL}`,
        `📞 للاستفسار والحجز: ${STORE_PHONE}`,
        '📍 مصر الجديدة، القاهرة',
        '',
        '#لابتوب #كمبيوتر #مصر_الجديدة #HiSenseMG',
    ];
    return lines.join('\n').slice(0, MAX_POST_CHARS);
}
