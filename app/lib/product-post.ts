import { classifyPcSubcategory, type PcSubcategory } from './pc-subcategories';
import { parseSpecs } from './specs-parser';
import type { StoreProduct } from './types';

/**
 * Pure helpers for the single-product Facebook post (approved design):
 * device-type label, clean Arabic spec rows, subtitle and caption.
 * Shared by the admin canvas renderer (client) and the publish endpoint
 * (server) so the preview, the downloaded PNG and the caption always agree.
 * Never surfaces raw Excel strings: every row is extracted + cleaned.
 */

export interface SpecRow {
    label: string;
    value: string;
}

export const PC_SUBCATEGORY_LABELS_AR: Record<PcSubcategory, string> = {
    desktops: 'جهاز كمبيوتر كامل',
    monitors: 'شاشة',
    graphics: 'كارت شاشة',
    ram: 'رامات',
    'hdd-ssd': 'تخزين',
    'mice-keyboards': 'ماوس وكيبورد',
    accessories: 'إكسسوارات',
};

export function isLaptop(product: StoreProduct): boolean {
    return product.category.toLowerCase() === 'laptop';
}

export function deviceTypeLabelAr(product: StoreProduct): string {
    if (isLaptop(product)) return 'لابتوب';
    return PC_SUBCATEGORY_LABELS_AR[classifyPcSubcategory(product)];
}

/** Model name cleaned for display: no comma soup, single spaces. */
export function displayModel(product: StoreProduct): string {
    return (product.model || '')
        .replace(/,/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function textOf(product: StoreProduct): string {
    return `${product.model} ${product.specs || ''}`;
}

function firstMatch(text: string, patterns: RegExp[]): string {
    for (const p of patterns) {
        const m = text.match(p);
        if (m) return (m[1] ?? m[0]).trim();
    }
    return '';
}

/** "Ci7-12th H" / "i5-4th" / "core i3" -> "Core i7-12th H" etc. */
export function cleanCpu(raw: string): string {
    if (!raw) return '';
    const amd = raw.match(/AMD\s+(A\d|Ryzen\s*\d(?:\s*\d{4}\w*)?)/i);
    if (amd) return `AMD ${amd[1].replace(/\s+/g, ' ')}`;
    const intel = raw.match(/(?:Ci|Core\s*i|i)([3579])\s*-?\s*(\d+(?:th|nd|rd|st))?\s*([A-Z])?/i);
    if (intel) {
        const gen = intel[2] ? `-${intel[2].toLowerCase()}` : '';
        const suffix = intel[3] && intel[2] ? ` ${intel[3].toUpperCase()}` : '';
        return `Core i${intel[1]}${gen}${suffix}`;
    }
    return raw.replace(/\s+/g, ' ').trim();
}

function extractCpu(product: StoreProduct): string {
    const text = textOf(product);
    const raw =
        firstMatch(text, [
            /(AMD\s+(?:A\d|Ryzen\s*\d(?:\s*\d{4}\w*)?))/i,
            /((?:Ci|Core\s*i|i)[3579]\s*-?\s*\d+(?:th|nd|rd|st)?\s*[A-Z]?)/i,
        ]) || product.cpu || '';
    // A bare generation ("HP 4TH") with a core marker elsewhere.
    if (!raw) {
        const core = text.match(/core\s+i([3579])/i);
        const gen = text.match(/\b(\d+(?:th|nd|rd|st))\b/i);
        if (core) return cleanCpu(`i${core[1]}${gen ? `-${gen[1]}` : ''}`);
    }
    return cleanCpu(raw);
}

function extractRam(product: StoreProduct): string {
    const text = textOf(product);
    let size = '';
    if (product.ram) size = product.ram.match(/(\d+)\s*GB/i)?.[1] || '';
    if (!size) {
        size =
            firstMatch(text, [
                /Ram\s*(\d+)\s*gb/i,
                /(\d+)\s*GB\s*(?:DDR\d|RAM)/i,
                // Desktop shorthand: "i5-4th,8GB,500GB" / "core i3 ,4,500"
                /i[3579][^,]*,\s*(\d{1,2})\s*(?:GB)?\s*,/i,
                /AMD\s+A\d\s*,\s*(\d{1,2})\s*,/i,
            ]) || '';
    }
    if (!size) return '';
    const ddr = text.match(/DDR\s*([345])/i);
    return `${size}GB${ddr ? ` DDR${ddr[1]}` : ''}`;
}

function extractStorage(product: StoreProduct): string {
    const text = textOf(product);
    if (product.ssd) {
        const m = product.ssd.match(/(\d+)\s*(GB|TB)/i);
        if (m) return `SSD ${m[1]}${m[2].toUpperCase()}`;
    }
    const ssd = text.match(/(?:SSD|NVMe)\s*(\d+)\s*(GB|TB)/i) || text.match(/(\d+)\s*(GB|TB)\s*(?:SSD|NVMe)/i);
    if (ssd) return `SSD ${ssd[1]}${ssd[2].toUpperCase()}`;
    const hdd = text.match(/(?:H\.?D\.?D\.?|HDD)\s*(\d+)\s*(GB|TB)/i);
    if (hdd) return `HDD ${hdd[1]}${hdd[2].toUpperCase()}`;
    // Desktop shorthand storage: the big number after RAM ("...,8,500 ...").
    const bare = text.match(/,\s*\d{1,2}\s*(?:GB)?\s*,\s*(\d{3,4})\s*(?:GB)?\b/i);
    if (bare) return `HDD ${bare[1]}GB`;
    const gb = text.match(/\b(250|320|500|750|1000)\s*GB\b/i);
    if (gb) return `HDD ${gb[1]}GB`;
    return '';
}

function extractDisplay(product: StoreProduct): string {
    const parsed = parseSpecs(product.specs || '', product.model);
    const raw = product.display || parsed.display;
    if (!raw) return '';
    const size = raw.match(/(\d+(?:\.\d+)?)/)?.[1];
    if (!size) return '';
    const kind = /FHD/i.test(`${raw} ${product.specs || ''}`) ? ' FHD' : /IPS/i.test(product.specs || '') ? ' IPS' : '';
    return `${size}"${kind}`;
}

/** "VGA Nvidia 4GB T600" / "VGA2GB" / "GTX 1050 4GB" -> clean value. */
export function extractVga(product: StoreProduct): string {
    const text = textOf(product);
    const named = text.match(
        /(Nvidia|GeForce|ATI|Radeon)?[^A-Za-z0-9]{0,12}(?:\d+\s*GB\s*)?(GTX\s*\d{3,4}(?:\s*Ti)?|GT\s*\d{3,4}|RX\s*\d{3,4}|R[579]\s*\d{3}|T\d{3,4}|P\d{3,4}|MX\d{3})\s*(?:(\d+)\s*GB)?/i
    );
    if (named && (named[1] || /VGA/i.test(text) || /^(GTX|GT|RX)/i.test(named[2]))) {
        const brand = named[1] ? `${named[1][0].toUpperCase()}${named[1].slice(1).toLowerCase()} ` : '';
        const chip = named[2].replace(/\s+/g, ' ').toUpperCase().replace(/^T(\d)/, 'T$1').replace(/^P(\d)/, 'P$1');
        // Memory may sit before the chip: "VGA 4GB Nvidia T1000".
        const mem =
            named[3] ||
            text.match(/VGA\s*(\d+)\s*GB/i)?.[1] ||
            text.match(/(\d+)\s*GB\s*(?:Nvidia|ATI)/i)?.[1] ||
            text.slice(Math.max(0, text.toUpperCase().indexOf('VGA'))).match(/(\d+)\s*GB/i)?.[1] ||
            '';
        return `${brand}${chip}${mem ? ` · ${mem}GB` : ''}`.trim();
    }
    const bare = text.match(/VGA\s*(\d+)\s*GB/i);
    if (bare) return `VGA ${bare[1]}GB`;
    return '';
}

function brandOf(product: StoreProduct): string {
    if (product.brand && !/^generic$/i.test(product.brand)) return product.brand;
    const m = textOf(product).match(
        /\b(HP|Dell|Lenovo|Samsung|Kingston|Lexar|Crucial|HikSemi|Gigamax|Targus|Western Digital|WD|Asus|Acer|MSI|2B|G\.?Max)\b/i
    );
    if (!m) return '';
    const b = m[1];
    return b.length <= 3 ? b.toUpperCase() : `${b[0].toUpperCase()}${b.slice(1).toLowerCase()}`;
}

function conditionOf(product: StoreProduct): string {
    const text = textOf(product);
    if (/\bused\b/i.test(text)) return 'مستعمل';
    if (/\bnew\b/i.test(text)) return 'جديد';
    return '';
}

function rows(...candidates: (SpecRow | null | false)[]): SpecRow[] {
    const seen = new Set<string>();
    const out: SpecRow[] = [];
    for (const c of candidates) {
        if (!c || !c.value.trim()) continue;
        if (seen.has(c.label)) continue;
        seen.add(c.label);
        out.push({ label: c.label, value: c.value.replace(/\s+/g, ' ').trim() });
        if (out.length >= 5) break;
    }
    return out;
}

function laptopRows(product: StoreProduct): SpecRow[] {
    return rows(
        { label: 'المعالج', value: extractCpu(product) },
        { label: 'الرام', value: extractRam(product) },
        { label: 'التخزين', value: extractStorage(product) },
        { label: 'الشاشة', value: extractDisplay(product) },
        { label: 'كارت الشاشة', value: extractVga(product) }
    );
}

function desktopRows(product: StoreProduct): SpecRow[] {
    const form = /\bT\b/.test(product.model) ? 'Tower' : /\bD\b/.test(product.model) ? 'Desktop' : '';
    return rows(
        { label: 'المعالج', value: extractCpu(product) },
        { label: 'الرام', value: extractRam(product) },
        { label: 'التخزين', value: extractStorage(product) },
        { label: 'كارت الشاشة', value: extractVga(product) },
        form ? { label: 'الشكل', value: form } : { label: 'الماركة', value: brandOf(product) },
        { label: 'الحالة', value: conditionOf(product) }
    );
}

function partRows(product: StoreProduct, sub: PcSubcategory): SpecRow[] {
    const text = textOf(product);
    const brand = brandOf(product);
    const condition = conditionOf(product);
    switch (sub) {
        case 'graphics': {
            const mem = text.match(/(\d+)\s*GB/i)?.[1];
            const ddr = text.match(/DDR\s*([345])/i)?.[1];
            return rows(
                { label: 'الموديل', value: extractVga(product).replace(/\s*·.*$/, '') },
                mem ? { label: 'الذاكرة', value: `${mem}GB${ddr ? ` DDR${ddr}` : ''}` } : null,
                { label: 'الشركة', value: /ati|radeon/i.test(text) ? 'ATI / Radeon' : /nvidia|geforce|gtx|gt\s/i.test(text) ? 'Nvidia' : brand },
                /2\s*fan/i.test(text) ? { label: 'التبريد', value: '2 Fan' } : /low\s*profil/i.test(text) ? { label: 'الشكل', value: 'Low Profile' } : /tower/i.test(text) ? { label: 'الشكل', value: 'Tower' } : null,
                { label: 'الحالة', value: condition }
            );
        }
        case 'ram': {
            const size = text.match(/(\d+)\s*GB/i)?.[1];
            const ddr = text.match(/DDR\s*([345])/i)?.[1];
            const speed = text.match(/\b(1600|1866|2133|2400|2666|2933|3200|3600|4800|5200|5600)\b/)?.[1];
            return rows(
                size ? { label: 'السعة', value: `${size}GB` } : null,
                ddr ? { label: 'النوع', value: `DDR${ddr}` } : null,
                speed ? { label: 'السرعة', value: `${speed}MHz` } : null,
                { label: 'الاستخدام', value: /laptop/i.test(text) ? 'Laptop' : /\bPC\b/i.test(text) ? 'PC' : '' },
                { label: 'الماركة', value: brand },
                { label: 'الحالة', value: condition }
            );
        }
        case 'hdd-ssd': {
            const size = text.match(/(\d+)\s*(GB|TB|T)\b/i);
            const kind = /nvme/i.test(text) ? 'SSD NVMe' : /ssd/i.test(text) ? 'SSD' : /passport|ext/i.test(text) ? 'HDD External' : 'HDD';
            return rows(
                { label: 'النوع', value: kind },
                size ? { label: 'السعة', value: `${size[1]}${size[2].toUpperCase() === 'T' ? 'TB' : size[2].toUpperCase()}` } : null,
                { label: 'الماركة', value: /w\.?d\.?|western/i.test(text) ? 'Western Digital' : brand },
                /purple/i.test(text) ? { label: 'السلسلة', value: 'Purple' } : null,
                { label: 'الحالة', value: condition }
            );
        }
        case 'monitors': {
            const size = text.match(/(\d+(?:\.\d+)?)\s*"/)?.[1];
            const ports = ['HDMI', 'DP', 'DVI', 'VGA'].filter((p) => new RegExp(`\\b${p}\\b`, 'i').test(text));
            return rows(
                size ? { label: 'المقاس', value: `${size}"` } : null,
                { label: 'الماركة', value: brand },
                ports.length ? { label: 'المداخل', value: ports.join(' · ') } : null,
                /led/i.test(text) ? { label: 'النوع', value: 'LED' } : /lcd/i.test(text) ? { label: 'النوع', value: 'LCD' } : null,
                { label: 'الحالة', value: condition }
            );
        }
        case 'mice-keyboards': {
            const isKb = /k\.b|keyboard/i.test(text);
            const isMouse = /mouse/i.test(text);
            return rows(
                { label: 'النوع', value: isKb && isMouse ? 'كيبورد + ماوس' : isKb ? 'كيبورد' : 'ماوس' },
                {
                    label: 'التوصيل',
                    value: /wireless|w\.l/i.test(text) ? 'Wireless' : /bluetooth/i.test(text) ? 'Bluetooth' : /usb/i.test(text) ? 'USB' : '',
                },
                { label: 'الماركة', value: brand },
                { label: 'الحالة', value: condition }
            );
        }
        default: {
            const kind =
                /flash/i.test(text) ? 'فلاشة USB'
                : /headphone/i.test(text) ? 'سماعة'
                : /bag/i.test(text) ? 'شنطة لابتوب'
                : /adaptor|adapter|charger/i.test(text) ? 'شاحن / أدابتور'
                : /speaker/i.test(text) ? 'سماعة خارجية'
                : /cable/i.test(text) ? 'كابل'
                : /cooler|fan/i.test(text) ? 'مروحة تبريد'
                : /power\s*joint/i.test(text) ? 'مشترك كهرباء'
                : /mouse\s*pad/i.test(text) ? 'ماوس باد'
                : /caddy/i.test(text) ? 'Caddy هارد'
                : /rack/i.test(text) ? 'راك هارد'
                : 'إكسسوار';
            const size = /flash/i.test(text) ? text.match(/(\d+)\s*GB/i)?.[1] : '';
            const ports = text.match(/(\d+)\s*port/i)?.[1];
            const length = text.match(/(\d+(?:\.\d+)?)\s*M\b/i)?.[1];
            const modelCode = firstMatch(text, [/\b([A-Z]{1,3}\d{3,4})\b/, /\b(G\d)\b/i]);
            return rows(
                { label: 'النوع', value: kind },
                size ? { label: 'السعة', value: `${size}GB` } : null,
                ports ? { label: 'عدد المنافذ', value: ports } : null,
                length && /cable/i.test(text) ? { label: 'الطول', value: `${length}M` } : null,
                { label: 'الماركة', value: brand },
                modelCode ? { label: 'الموديل', value: modelCode.toUpperCase() } : null,
                { label: 'الحالة', value: condition }
            );
        }
    }
}

/** Up to 5 clean spec rows for the post image / caption. Never empty. */
export function buildSpecRows(product: StoreProduct): SpecRow[] {
    let result: SpecRow[];
    if (isLaptop(product)) {
        result = laptopRows(product);
    } else {
        const sub = classifyPcSubcategory(product);
        result = sub === 'desktops' ? desktopRows(product) : partRows(product, sub);
    }
    if (result.length === 0) {
        result = rows(
            { label: 'النوع', value: deviceTypeLabelAr(product) },
            { label: 'الماركة', value: brandOf(product) },
            { label: 'الحالة', value: conditionOf(product) }
        );
    }
    if (result.length === 1) {
        result = rows(result[0], { label: 'النوع', value: deviceTypeLabelAr(product) });
    }
    return result.slice(0, 5);
}

/** Optional Arabic subtitle under the model; '' when nothing sensible. */
export function productSubtitleAr(product: StoreProduct): string {
    if (isLaptop(product)) {
        const text = textOf(product).toLowerCase();
        if (/z\s?book|precision|workstation/.test(text)) return 'لابتوب ورك ستيشن للأعمال والجرافيك';
        if (/gaming|loq|legion|omen|nitro|tuf|rog/.test(text)) return 'لابتوب جيمينج';
        if (/elitebook|latitude|thinkpad|probook/.test(text)) return 'لابتوب أعمال عملي واعتمادي';
        return 'لابتوب متوفر دلوقتي في المحل';
    }
    const sub = classifyPcSubcategory(product);
    if (sub === 'desktops') return 'جهاز مكتبي جاهز للشغل والدراسة';
    return '';
}
