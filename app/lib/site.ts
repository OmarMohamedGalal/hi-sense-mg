export const FB_URL = 'https://www.facebook.com/profile.php?id=61565876215208';
export const STORE_PHONE_DISPLAY = '+20 100 586 2727';
export const STORE_PHONE_TEL = 'tel:+201005862727';
export const WHATSAPP_URL = 'https://wa.me/201005862727';

export function formatPrice(price: number): string {
    return Number(price).toLocaleString('en-US');
}
