import { buildSpecRows, deviceTypeLabelAr, displayModel, productSubtitleAr } from './product-post';
import { getSmartLaptopImage, getSmartPcImage, getStringHash } from './image-utils';
import type { StoreProduct } from './types';

/**
 * Canvas renderer for the approved single-product Facebook post design
 * (1080x1350, light paper + navy). Runs in the admin browser so Arabic
 * shaping is handled by the browser's text engine (ctx.direction='rtl'),
 * which server-side Satori/next-og cannot do without an embedded font.
 */

export const POST_W = 1080;
export const POST_H = 1350;

const PAPER = '#FAF9F6';
const NAVY = '#1E2859';
const SKY = '#3882F6';
const INK = '#141828';
const MUTED = '#646C80';
const LINE = '#E4E2DC';
const PRICE_BG = '#E8F0FE';
const FONT = `'Segoe UI', Tahoma, Arial, sans-serif`;

/** Largest font size (<= start) whose measured width fits maxWidth. */
export function fitFontSize(
    measure: (size: number) => number,
    start: number,
    min: number,
    maxWidth: number
): number {
    let size = start;
    while (size > min && measure(size) > maxWidth) size -= 2;
    return size;
}

/** Wrap words into at most maxLines lines fitting maxWidth (measure injected). */
export function wrapLines(
    text: string,
    measure: (line: string) => number,
    maxWidth: number,
    maxLines: number
): string[] {
    const words = text.split(/\s+/).filter(Boolean);
    const lines: string[] = [];
    let line = '';
    for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        if (measure(test) > maxWidth && line) {
            lines.push(line);
            line = word;
            if (lines.length === maxLines) break;
        } else {
            line = test;
        }
    }
    if (lines.length < maxLines && line && !lines.includes(line)) lines.push(line);
    return lines.slice(0, maxLines);
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
    return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = src;
    });
}

export function productImageSrc(product: StoreProduct): string {
    if (product.image) return product.image;
    const hash = getStringHash(product.model + '-' + product.id);
    return product.category.toLowerCase() === 'laptop'
        ? getSmartLaptopImage(product.brand || 'HP', product.model, hash)
        : getSmartPcImage(product.model, hash);
}

function roundedCard(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 2;
    ctx.stroke();
}

function drawContain(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    x: number,
    y: number,
    w: number,
    h: number
) {
    const scale = Math.min(w / img.naturalWidth, h / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 28);
    ctx.clip();
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    ctx.restore();
}

export async function drawProductPost(
    canvas: HTMLCanvasElement,
    product: StoreProduct
): Promise<void> {
    canvas.width = POST_W;
    canvas.height = POST_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas غير متاح في المتصفح');

    const [logo, photo] = await Promise.all([
        loadImage('/logo.png'),
        loadImage(productImageSrc(product)),
    ]);

    const M = 64; // side margin
    const right = POST_W - M;

    // Background + top navy bar
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, POST_W, POST_H);
    ctx.fillStyle = NAVY;
    ctx.fillRect(0, 0, POST_W, 10);

    // Logo top-right
    if (logo) {
        const lw = 340;
        const lh = (logo.naturalHeight / logo.naturalWidth) * lw;
        ctx.drawImage(logo, right - lw, 40, lw, Math.min(lh, 130));
    } else {
        ctx.fillStyle = NAVY;
        ctx.font = `800 52px ${FONT}`;
        ctx.direction = 'ltr';
        ctx.textAlign = 'right';
        ctx.fillText('Hi-sense MG', right, 110);
    }

    // Device-type pill top-left (Arabic)
    const typeLabel = deviceTypeLabelAr(product);
    ctx.font = `700 40px ${FONT}`;
    const pillTextW = ctx.measureText(typeLabel).width;
    const pillW = pillTextW + 72;
    ctx.beginPath();
    ctx.roundRect(M, 58, pillW, 80, 40);
    ctx.fillStyle = NAVY;
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(typeLabel, M + pillW / 2, 100);
    ctx.textBaseline = 'alphabetic';

    // Model name (right-aligned, shrink then wrap to 2 lines)
    const model = displayModel(product);
    const maxNameW = POST_W - M * 2;
    const nameSize = fitFontSize(
        (s) => {
            ctx.font = `800 ${s}px ${FONT}`;
            return ctx.measureText(model).width;
        },
        72,
        44,
        maxNameW
    );
    ctx.font = `800 ${nameSize}px ${FONT}`;
    const nameLines =
        ctx.measureText(model).width <= maxNameW
            ? [model]
            : wrapLines(model, (l) => ctx.measureText(l).width, maxNameW, 2);
    ctx.fillStyle = NAVY;
    ctx.direction = 'ltr';
    ctx.textAlign = 'right';
    let y = 238;
    for (const line of nameLines) {
        ctx.fillText(line, right, y);
        y += nameSize + 14;
    }

    // Optional Arabic subtitle
    const subtitle = productSubtitleAr(product);
    if (subtitle) {
        ctx.font = `500 36px ${FONT}`;
        ctx.fillStyle = MUTED;
        ctx.direction = 'rtl';
        ctx.textAlign = 'right';
        ctx.fillText(subtitle, right, y + 22);
        y += 66;
    }

    // Price pill (light blue, right-aligned): "46,000 جنيه"
    const priceText = Number(product.price).toLocaleString('en-US');
    ctx.font = `800 62px ${FONT}`;
    const priceW = ctx.measureText(priceText).width;
    ctx.font = `700 44px ${FONT}`;
    const egpW = ctx.measureText('جنيه').width;
    const pricePillW = priceW + egpW + 110;
    const priceY = Math.max(y + 16, 408);
    ctx.beginPath();
    ctx.roundRect(right - pricePillW, priceY, pricePillW, 104, 52);
    ctx.fillStyle = PRICE_BG;
    ctx.fill();
    ctx.fillStyle = NAVY;
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.font = `700 44px ${FONT}`;
    ctx.fillText('جنيه', right - 40, priceY + 70);
    ctx.direction = 'ltr';
    ctx.font = `800 62px ${FONT}`;
    ctx.fillText(priceText, right - 56 - egpW, priceY + 74);

    // Bottom row: image card RIGHT, specs card LEFT
    const top = Math.max(priceY + 140, 566);
    const bottom = POST_H - 138;
    const cardH = bottom - top;
    const imgCardX = right - 470;
    roundedCard(ctx, imgCardX, top, 470, cardH, 36);
    if (photo) {
        drawContain(ctx, photo, imgCardX + 16, top + 16, 470 - 32, cardH - 32);
    } else if (logo) {
        // Clean placeholder: logo centered on the white card.
        const lw = 300;
        const lh = (logo.naturalHeight / logo.naturalWidth) * lw;
        ctx.drawImage(logo, imgCardX + (470 - lw) / 2, top + (cardH - lh) / 2, lw, lh);
    }

    const specsX = M;
    const specsW = imgCardX - 36 - specsX;
    const specsRight = specsX + specsW - 36;
    roundedCard(ctx, specsX, top, specsW, cardH, 36);
    ctx.fillStyle = NAVY;
    ctx.font = `800 42px ${FONT}`;
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.fillText('المواصفات', specsRight, top + 66);

    const rows = buildSpecRows(product);
    const rowsTop = top + 96;
    const rowH = Math.min(112, (cardH - 116) / Math.max(rows.length, 1));
    rows.forEach((row, i) => {
        const ry = rowsTop + i * rowH;
        ctx.font = `600 30px ${FONT}`;
        ctx.fillStyle = MUTED;
        ctx.direction = 'rtl';
        ctx.textAlign = 'right';
        ctx.fillText(row.label, specsRight, ry + 34);
        const valueSize = fitFontSize(
            (s) => {
                ctx.font = `800 ${s}px ${FONT}`;
                return ctx.measureText(row.value).width;
            },
            37,
            24,
            specsW - 72
        );
        ctx.font = `800 ${valueSize}px ${FONT}`;
        ctx.fillStyle = INK;
        ctx.direction = 'ltr';
        ctx.fillText(row.value, specsRight, ry + 34 + valueSize + 12);
        if (i < rows.length - 1) {
            ctx.strokeStyle = LINE;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(specsX + 36, ry + rowH - 8);
            ctx.lineTo(specsRight, ry + rowH - 8);
            ctx.stroke();
        }
    });

    // Footer: phone left (sky), store + area right
    ctx.font = `800 34px ${FONT}`;
    ctx.fillStyle = SKY;
    ctx.direction = 'ltr';
    ctx.textAlign = 'left';
    ctx.fillText('+20 100 586 2727', M, POST_H - 62);
    ctx.font = `700 32px ${FONT}`;
    ctx.fillStyle = NAVY;
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.fillText('مصر الجديدة، القاهرة', right, POST_H - 62);
    const areaW = ctx.measureText('مصر الجديدة، القاهرة').width;
    ctx.direction = 'ltr';
    ctx.font = `800 30px ${FONT}`;
    ctx.fillText('Hi-sense MG ·', right - areaW - 16, POST_H - 62);
}

export async function generateProductPostPng(product: StoreProduct): Promise<Blob> {
    const canvas = document.createElement('canvas');
    await drawProductPost(canvas, product);
    return new Promise((resolve, reject) => {
        canvas.toBlob(
            (blob) => (blob ? resolve(blob) : reject(new Error('تعذر توليد الصورة'))),
            'image/png'
        );
    });
}

/** Same approved design as a JPEG (smaller upload for multi-photo posts). */
export async function generateProductPostJpeg(
    product: StoreProduct,
    quality = 0.85,
    scale = 1
): Promise<Blob> {
    const canvas = document.createElement('canvas');
    await drawProductPost(canvas, product);
    let out = canvas;
    if (scale !== 1) {
        out = document.createElement('canvas');
        out.width = Math.round(POST_W * scale);
        out.height = Math.round(POST_H * scale);
        const octx = out.getContext('2d');
        if (!octx) throw new Error('Canvas غير متاح في المتصفح');
        octx.fillStyle = PAPER;
        octx.fillRect(0, 0, out.width, out.height);
        octx.drawImage(canvas, 0, 0, out.width, out.height);
    }
    return new Promise((resolve, reject) => {
        out.toBlob(
            (blob) => (blob ? resolve(blob) : reject(new Error('تعذر توليد الصورة'))),
            'image/jpeg',
            quality
        );
    });
}
