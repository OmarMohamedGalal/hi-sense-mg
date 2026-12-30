// Single source of truth for PC subcategory classification.
//
// Every PC product belongs to EXACTLY ONE subcategory. The old keyword-OR
// filtering put complete desktop cases (which mention VGA / 500GB / RAM in
// their specs) under graphics and storage too. Here DESKTOPS are matched
// FIRST, so a full case can never leak into a parts category, and a few
// accessory overrides (flash drives, cables, mouse pads) run before the
// parts rules they would otherwise trip (Kingston flash -> storage,
// "VGA to HDMI" cable -> graphics, mouse pad -> mice).

export type PcSubcategory =
    | 'desktops'
    | 'monitors'
    | 'graphics'
    | 'ram'
    | 'hdd-ssd'
    | 'mice-keyboards'
    | 'accessories';

export const PC_SUBCATEGORY_IDS: PcSubcategory[] = [
    'desktops',
    'monitors',
    'graphics',
    'ram',
    'hdd-ssd',
    'mice-keyboards',
    'accessories',
];

interface ClassifiableProduct {
    model: string;
    specs?: string | null;
    brand?: string | null;
}

// Complete desktop cases, in the formats the store actually writes them:
//   "HP AMD A6 ,4,250 D VGA2GB"
//   "Dell Optiplex 3020 i5-4th,8GB,500GB T"
//   "Used core i3 ,4,500 D HP 4TH"
//   "Used core i5-10th,500,8GB HP T 600 G5"
const DESKTOP_PATTERNS: RegExp[] = [
    // Business desktop lines
    /\boptiplex\b|\boptiplix\b|\belitedesk\b|\bprodesk\b|\bthinkcentre\b|\bthinkcenter\b|\bveriton\b|\besprimo\b/,
    // "Used core i5 ..." cases
    /\bused\s+core\b/,
    // AMD A-series APUs in cases ("HP AMD A6 ...")
    /\bamd\s+a(4|6|8|10)\b|\bhp\s+amd\b/,
    // Core i3/i5/i7/i9 with generation + specs context ("i5-4th,8GB,500GB")
    /\bcore\s+i[3579]\b.*(\d+(st|nd|rd|th)\b|gb\b|,\s*\d)/,
    /\bi[3579]\s*-\s*\d+(st|nd|rd|th)\b.*(gb\b|,\s*\d|\b[dt]\b)/,
    // Brand + CPU + RAM/storage spec string
    /\b(hp|dell|lenovo|acer|asus)\b.*\b(core\s+i[3579]|i[3579]|ryzen\s*[357]|amd)\b.*(gb\b|,\s*\d)/,
    // Known desktop model numbers with CPU/brand context ("600 G5", "7040", "3020")
    /\b(600|7050|7040|3020|3040|5050|800|705)\s*(g\d)?\b.*\b(hp|dell|core|i[3579]|used)\b/,
    /\b(hp|dell|used|core|i[3579])\b.*\b(600\s*g\d|7040|3020)\b/,
    // CPU specs ending in a form-factor marker: "... 500 D" / "... 500 T"
    /\b(core|i[3579]|amd|ryzen)\b.*,\s*\d+.*\b[dt]\b/,
];

// Accessories that would otherwise trip a parts rule. Checked after
// desktops, before monitors/graphics/storage/mice.
const ACCESSORY_OVERRIDE_PATTERNS: RegExp[] = [
    /\bflash\b/, // FLASH 32GB KINGSTON -> not storage
    /\bcable\b/, // Cable DP to VGA / cable screen / cable power PC
    /\bvga\s+to\b|\bdp\s+to\b/, // VGA to HDMI adapter
    /\bmouse\s*pad\b/, // Mouse Pad -> not a mouse
    /\bbag\b|\badaptor\b|\badapter\b|\bheadphone\b|\bspeaker\b|\bpower\s+joint\b/,
    /\bcooler\b|\bstand\b|\bcaddy\b|\brack\b|\bcleaning\b|\bwi-?fi\b|\bcharger\b/,
];

const MONITOR_PATTERNS: RegExp[] = [/\bled\b/, /\bmonitor\b/, /\blcd\b/];

const GRAPHICS_PATTERNS: RegExp[] = [
    /\bvga\s+(gt|gtx|rx|r[579])\b/,
    /\bgtx\s*\d/,
    /\bgt\s*\d{3,4}\b/,
    /\bnvidia\b|\bgeforce\b|\bradeon\b|\bati\b/,
    /\brx\s*\d{3,4}\b/,
];

const RAM_PATTERNS: RegExp[] = [/^\s*ram\b/, /\bram\s*\d/, /\bddr[345]\b/];

const STORAGE_PATTERNS: RegExp[] = [
    /\bssd\b/,
    /\bnvme\b/,
    /\bhdd\b|\bh\.d\.d\b/,
    /\bpassport\b/,
    /^\s*h\.s\b/,
    /\blexar\s*\d/,
    /\bkingston\b.*\b(gb|ssd)\b/,
    /\bhard\s*(disk|drive)\b/,
];

const MICE_KEYBOARD_PATTERNS: RegExp[] = [/\bmouse\b/, /\bk\.b\b/, /\bkeyboard\b/];

function matchesAny(text: string, patterns: RegExp[]): boolean {
    return patterns.some((p) => p.test(text));
}

export function classifyPcSubcategory(product: ClassifiableProduct): PcSubcategory {
    const text = `${product.model} ${product.specs ?? ''}`.toLowerCase();

    // 1. Complete cases first — they mention VGA/RAM/storage in their specs.
    if (matchesAny(text, DESKTOP_PATTERNS)) return 'desktops';
    // 2. Accessory overrides that trip parts keywords.
    if (matchesAny(text, ACCESSORY_OVERRIDE_PATTERNS)) return 'accessories';
    // 3. Parts, in a fixed priority order.
    if (matchesAny(text, MONITOR_PATTERNS)) return 'monitors';
    if (matchesAny(text, GRAPHICS_PATTERNS)) return 'graphics';
    if (matchesAny(text, RAM_PATTERNS)) return 'ram';
    if (matchesAny(text, STORAGE_PATTERNS)) return 'hdd-ssd';
    if (matchesAny(text, MICE_KEYBOARD_PATTERNS)) return 'mice-keyboards';
    // 4. Anything else is an accessory.
    return 'accessories';
}

export function isDesktopPc(product: ClassifiableProduct): boolean {
    return classifyPcSubcategory(product) === 'desktops';
}

/**
 * Display order Omar asked for: complete desktops first, then the expensive
 * categories (graphics, RAM), then monitors, storage, mice/keyboards,
 * accessories. Filter chips and the default /pcs ordering both use this.
 */
export const PC_DISPLAY_ORDER: PcSubcategory[] = [
    'desktops',
    'graphics',
    'ram',
    'monitors',
    'hdd-ssd',
    'mice-keyboards',
    'accessories',
];

interface SortableProduct extends ClassifiableProduct {
    price: number;
}

/** Default PC ordering: subcategory group (above), price descending inside. */
export function comparePcProducts(a: SortableProduct, b: SortableProduct): number {
    const groupDiff =
        PC_DISPLAY_ORDER.indexOf(classifyPcSubcategory(a)) -
        PC_DISPLAY_ORDER.indexOf(classifyPcSubcategory(b));
    if (groupDiff !== 0) return groupDiff;
    if (b.price !== a.price) return b.price - a.price;
    return a.model.localeCompare(b.model);
}

export function sortPcProducts<T extends SortableProduct>(products: T[]): T[] {
    return [...products].sort(comparePcProducts);
}
