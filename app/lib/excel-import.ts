import ExcelJS from 'exceljs';
import crypto from 'crypto';
import { parseSpecs } from './specs-parser';
import { pickLaptopImage, pickPcImage } from './product-images';
import { cleanString, validPrice } from './security';
import type { StoreProduct } from './types';

/**
 * Safe Excel/CSV catalog import. Replaces the vulnerable xlsx@0.18.5 parser
 * with exceljs (xlsx) + a small hand-rolled CSV parser, with hard limits on
 * file structure. Sheet heuristics are preserved from the original code:
 *  - a sheet whose name contains "laptop" or whose first row mentions
 *    "lap top"/"notebook" is a laptop sheet (model | specs | price, with
 *    section-header rows), replacing laptops only;
 *  - any other sheet is a PC sheet (item | price), replacing PC only.
 */

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const MAX_SHEETS = 10;
const MAX_ROWS_PER_SHEET = 2000;
const MAX_COLS = 20;
const MAX_CELL_CHARS = 500;

export interface ImportParseResult {
    products: StoreProduct[];
    laptopsAdded: number;
    pcsAdded: number;
    categoriesToReplace: string[];
}

type Row = string[];

function cellText(value: unknown): string {
    if (value === null || value === undefined) return '';
    if (typeof value === 'object') {
        const v = value as Record<string, unknown>;
        if (typeof v.text === 'string') return v.text;
        if (typeof v.result === 'string' || typeof v.result === 'number') return String(v.result);
        if (Array.isArray(v.richText)) {
            return v.richText.map((r) => String((r as Record<string, unknown>).text ?? '')).join('');
        }
        return '';
    }
    return String(value);
}

async function parseXlsx(buffer: Buffer): Promise<{ name: string; rows: Row[] }[]> {
    const workbook = new ExcelJS.Workbook();
    // exceljs types expect its own Buffer flavor; the runtime accepts Node Buffer.
    await workbook.xlsx.load(buffer as unknown as ExcelJS.Buffer);
    if (workbook.worksheets.length > MAX_SHEETS) {
        throw new Error(`Too many sheets (max ${MAX_SHEETS})`);
    }
    const sheets: { name: string; rows: Row[] }[] = [];
    for (const sheet of workbook.worksheets) {
        const rows: Row[] = [];
        sheet.eachRow({ includeEmpty: false }, (row) => {
            if (rows.length >= MAX_ROWS_PER_SHEET) return;
            const values = (row.values as unknown[]).slice(1, MAX_COLS + 1);
            rows.push(values.map((v) => cleanString(cellText(v), MAX_CELL_CHARS)));
        });
        sheets.push({ name: sheet.name, rows });
    }
    return sheets;
}

/** Minimal RFC-4180-style CSV parser: quoted fields, escaped quotes, CRLF. */
export function parseCsv(text: string): Row[] {
    const rows: Row[] = [];
    let row: string[] = [];
    let field = '';
    let inQuotes = false;
    const pushField = () => {
        if (row.length < MAX_COLS) row.push(cleanString(field, MAX_CELL_CHARS));
        field = '';
    };
    const pushRow = () => {
        pushField();
        if (rows.length < MAX_ROWS_PER_SHEET) rows.push(row);
        row = [];
    };
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (inQuotes) {
            if (ch === '"') {
                if (text[i + 1] === '"') { field += '"'; i++; }
                else inQuotes = false;
            } else if (field.length < MAX_CELL_CHARS * 2) {
                field += ch;
            }
        } else if (ch === '"') {
            inQuotes = true;
        } else if (ch === ',') {
            pushField();
        } else if (ch === '\n') {
            pushRow();
        } else if (ch !== '\r') {
            if (field.length < MAX_CELL_CHARS * 2) field += ch;
        }
    }
    if (field.length > 0 || row.length > 0) pushRow();
    return rows;
}

const KNOWN_BRANDS = ['HP', 'Dell', 'Lenovo', 'Acer', 'Asus', 'Apple', 'MacBook', 'Samsung', 'Toshiba', 'MSI'];

export async function parseCatalogFile(
    buffer: Buffer,
    filename: string
): Promise<ImportParseResult> {
    const lower = filename.toLowerCase();
    let sheets: { name: string; rows: Row[] }[];
    if (lower.endsWith('.xlsx')) {
        // Magic bytes: xlsx is a ZIP archive ("PK\x03\x04").
        if (buffer.length < 4 || buffer[0] !== 0x50 || buffer[1] !== 0x4b) {
            throw new Error('Invalid .xlsx file');
        }
        sheets = await parseXlsx(buffer);
    } else if (lower.endsWith('.csv')) {
        const text = buffer.toString('utf-8').replace(/^\uFEFF/, '');
        // A CSV named "laptops.csv" is treated as a laptop sheet.
        sheets = [{ name: lower.includes('laptop') ? 'laptops' : 'pc', rows: parseCsv(text) }];
    } else {
        throw new Error('Only .xlsx and .csv files are allowed');
    }

    const products: StoreProduct[] = [];
    const seen = new Set<string>();
    let laptopsAdded = 0;
    let pcsAdded = 0;

    const pushUnique = (product: StoreProduct): boolean => {
        const key = `${product.category}|${product.model.toLowerCase()}|${product.specs.toLowerCase()}|${product.price}`;
        if (seen.has(key)) return false;
        seen.add(key);
        products.push(product);
        return true;
    };

    for (const { name: sheetName, rows } of sheets) {
        if (rows.length === 0) continue;
        const isLaptopSheet =
            sheetName.toLowerCase().includes('laptop') ||
            (rows[0] || []).some((cell) => {
                const c = cell.toLowerCase();
                return c.includes('lap top') || c.includes('notebook');
            });

        if (isLaptopSheet) {
            let currentSection = 'General';
            for (let i = 0; i < rows.length; i++) {
                const row = rows[i];
                if (row.length === 0) continue;
                const col0 = cleanString(row[0], 200);
                const col1 = cleanString(row[1], MAX_CELL_CHARS);
                const priceVal = validPrice(row[2]);

                // Section header heuristic (preserved from original).
                if (col1 && priceVal === null && i > 0 && !col0) {
                    currentSection = cleanString(col1, 120);
                    continue;
                }
                if (priceVal !== null && col0) {
                    const modelName = col0;
                    const specs = col1 || modelName;
                    let brand = 'Unknown';
                    const firstWord = modelName.split(' ')[0];
                    if (KNOWN_BRANDS.some((b) => b.toLowerCase() === firstWord.toLowerCase())) {
                        brand = firstWord;
                    } else if (currentSection) {
                        const sectionFirst = currentSection.split(' ')[0];
                        if (KNOWN_BRANDS.some((b) => b.toLowerCase() === sectionFirst.toLowerCase())) {
                            brand = sectionFirst;
                        }
                    }
                    const parsed = parseSpecs(specs, modelName);
                    if (pushUnique({
                        id: crypto.randomUUID(),
                        category: 'Laptop',
                        brand: cleanString(brand, 60),
                        model: modelName,
                        specs,
                        price: priceVal,
                        section: currentSection,
                        image: pickLaptopImage(brand, modelName, priceVal),
                        cpu: parsed.cpu || undefined,
                        ram: parsed.ram || undefined,
                        ssd: parsed.ssd || undefined,
                        display: parsed.display || undefined,
                    })) {
                        laptopsAdded++;
                    }
                }
            }
        } else {
            for (const row of rows) {
                if (row.length < 2) continue;
                const itemName = cleanString(row[0], 200);
                const priceVal = validPrice(row[1]);
                if (
                    !itemName ||
                    priceVal === null ||
                    ['الصنف', 'item', 'name'].includes(itemName.toLowerCase())
                ) {
                    continue;
                }
                if (pushUnique({
                    id: crypto.randomUUID(),
                    category: 'PC',
                    brand: 'Generic',
                    model: itemName,
                    specs: itemName,
                    price: priceVal,
                    image: pickPcImage(itemName, pcsAdded),
                })) {
                    pcsAdded++;
                }
            }
        }
    }

    const categoriesToReplace: string[] = [];
    if (laptopsAdded > 0) categoriesToReplace.push('Laptop');
    if (pcsAdded > 0) categoriesToReplace.push('PC');

    return { products, laptopsAdded, pcsAdded, categoriesToReplace };
}
