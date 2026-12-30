// Cart types + WhatsApp checkout message builder (pure, unit-testable).
// The WhatsApp number itself lives in app/lib/site.ts (WHATSAPP_URL);
// callers pass it in so this module stays dependency-free.

export interface CartItem {
    id: string;
    model: string;
    specs?: string;
    price: number;
    image?: string | null;
    category: string;
    qty: number;
}

export interface CartCustomer {
    username: string;
    phone?: string;
}

export function cartSubtotal(items: CartItem[]): number {
    return items.reduce((sum, item) => sum + item.price * item.qty, 0);
}

export function cartCount(items: CartItem[]): number {
    return items.reduce((sum, item) => sum + item.qty, 0);
}

function formatEgp(amount: number): string {
    return `${Number(amount).toLocaleString('en-US')} جنيه`;
}

/**
 * Arabic order message sent to Mohamed Galal on WhatsApp.
 * The customer just presses "send" in WhatsApp — that is the whole checkout.
 * Product links are included while the message stays a reasonable length.
 */
export function buildWhatsAppOrderMessage(
    items: CartItem[],
    customer: CartCustomer,
    siteUrl = 'https://hi-sense-mg.vercel.app'
): string {
    const lines: string[] = [
        'السلام عليكم أستاذ محمد جلال،',
        `أنا ${customer.username} ومهتم بشراء المنتجات دي من موقع Hi-sense:`,
        '',
    ];

    const itemLines = items.map(
        (item) => `• ${item.model} ×${item.qty} — ${formatEgp(item.price * item.qty)}`
    );
    const linkLines = items.map((item) => `${siteUrl.replace(/\/$/, '')}/product/${item.id}`);

    lines.push(...itemLines);

    // Include product links only if the whole message stays short enough
    // for a comfortable WhatsApp prefill.
    const withLinks = [...lines, '', ...linkLines];
    if (withLinks.join('\n').length <= 1200) {
        lines.push('', ...linkLines);
    }

    lines.push('', `الإجمالي: ${formatEgp(cartSubtotal(items))}`);
    if (customer.phone) {
        lines.push(`رقم تليفوني: ${customer.phone}`);
    }
    return lines.join('\n');
}

export function buildWhatsAppOrderUrl(
    whatsappBaseUrl: string,
    items: CartItem[],
    customer: CartCustomer,
    siteUrl?: string
): string {
    const message = buildWhatsAppOrderMessage(items, customer, siteUrl);
    return `${whatsappBaseUrl}?text=${encodeURIComponent(message)}`;
}
