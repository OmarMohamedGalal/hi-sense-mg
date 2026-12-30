import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from './auth';
import { getUserByEmail } from './store';
import { rateLimitHit } from './redis-store';
import type { StoreUser } from './types';

/**
 * CSRF/origin guard for mutating routes. SameSite=strict cookies already block
 * most cross-site sends; this is defence in depth. A missing Origin/Referer is
 * only tolerated outside production (curl/local tests).
 */
export function checkOrigin(req: NextRequest): NextResponse | null {
    const host = req.headers.get('host');
    const origin = req.headers.get('origin') || req.headers.get('referer');
    if (!origin) {
        if (process.env.NODE_ENV !== 'production') return null;
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    try {
        const originHost = new URL(origin).host;
        if (!host || originHost !== host) {
            return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }
    } catch {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    return null;
}

export function clientIp(req: NextRequest): string {
    const forwarded = req.headers.get('x-forwarded-for');
    if (forwarded) return forwarded.split(',')[0].trim();
    return req.headers.get('x-real-ip') || 'unknown';
}

export async function checkRateLimit(
    key: string,
    limit: number,
    windowSeconds: number
): Promise<NextResponse | null> {
    try {
        const result = await rateLimitHit(key, limit, windowSeconds);
        if (!result.allowed) {
            return NextResponse.json(
                { error: 'Too many requests. Please try again later.' },
                { status: 429, headers: { 'Retry-After': String(result.retryAfter) } }
            );
        }
    } catch (err) {
        // If the limiter itself is down, fail closed for sensitive actions is
        // handled by the caller context; here we log and allow so a Redis blip
        // does not lock the admin out of everything. Auth still applies.
        console.error('Rate limit check failed:', err);
    }
    return null;
}

/**
 * Admin authorization: a valid token is NOT enough. The user must still exist
 * in the database with role Admin (so deleting/demoting an account revokes
 * access immediately), and if ADMIN_EMAILS is set the email must be allowlisted.
 */
export async function requireAdmin(
    req: NextRequest
): Promise<{ user: StoreUser } | { error: NextResponse }> {
    const originError = checkOrigin(req);
    if (originError) return { error: originError };

    const payload = await getCurrentUser(req);
    if (!payload) {
        return { error: NextResponse.json({ error: 'Unauthorized. Admin access required.' }, { status: 401 }) };
    }
    let user: StoreUser | undefined;
    try {
        user = await getUserByEmail(payload.email);
    } catch {
        return { error: NextResponse.json({ error: 'Database unavailable' }, { status: 503 }) };
    }
    if (!user || user.role !== 'Admin' || user.id !== payload.id) {
        return { error: NextResponse.json({ error: 'Unauthorized. Admin access required.' }, { status: 401 }) };
    }
    const allowlist = (process.env.ADMIN_EMAILS || '')
        .split(',')
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean);
    if (allowlist.length > 0 && !allowlist.includes(user.email.toLowerCase())) {
        return { error: NextResponse.json({ error: 'Unauthorized. Admin access required.' }, { status: 401 }) };
    }
    return { user };
}

// ─── Input validation helpers ────────────────────────────────────────────────
export const MAX_PRICE = 10_000_000;

export function cleanString(value: unknown, maxLength: number): string {
    if (typeof value !== 'string' && typeof value !== 'number') return '';
    // Strip control characters (keep normal whitespace).
    return String(value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLength);
}

export function validCategory(value: unknown): 'Laptop' | 'PC' | null {
    const v = cleanString(value, 20).toLowerCase();
    if (v === 'laptop') return 'Laptop';
    if (v === 'pc') return 'PC';
    return null;
}

export function validPrice(value: unknown): number | null {
    const n = typeof value === 'number' ? value : Number(cleanString(value, 30).replace(/,/g, ''));
    if (!Number.isFinite(n) || n <= 0 || n > MAX_PRICE) return null;
    return Math.round(n * 100) / 100;
}

/** Only local /images/... paths or https URLs. Rejects javascript:, data:, //host. */
export function validImage(value: unknown): string | null {
    const v = cleanString(value, 500);
    if (!v) return null;
    if (v.startsWith('/images/') && !v.includes('..') && !v.includes('\\')) return v;
    try {
        const url = new URL(v);
        if (url.protocol === 'https:') return url.toString();
    } catch { /* fall through */ }
    return null;
}

/** Read a JSON body with a size cap. Returns null on invalid/oversized input. */
export async function readJsonBody(req: NextRequest, maxBytes = 32_768): Promise<Record<string, unknown> | null> {
    const length = Number(req.headers.get('content-length') || 0);
    if (length > maxBytes) return null;
    try {
        const text = await req.text();
        if (text.length > maxBytes) return null;
        const parsed = JSON.parse(text);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
        return parsed as Record<string, unknown>;
    } catch {
        return null;
    }
}
