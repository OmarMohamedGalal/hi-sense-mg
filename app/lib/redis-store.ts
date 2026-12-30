import { createClient, type RedisClientType } from 'redis';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import type { StoreProduct, StoreUser, AuditEntry } from './types';

export type { StoreProduct, StoreUser, AuditEntry };

/**
 * Storage layout (v2):
 *   hisense:v2:products          HASH  field=product id, value=JSON
 *   hisense:v2:users             HASH  field=lowercase email, value=JSON
 *   hisense:v2:meta              HASH  lastImportAt, facebook publish state, ...
 *   hisense:v2:audit             LIST  JSON entries, capped at 200 (newest first)
 *   hisense:v2:backup:<iso-ts>   STRING JSON array snapshot, 30-day TTL, last ~10 kept
 *   hisense:v2:rl:<key>          rate-limit counters with TTL
 * Legacy keys hisense:products / hisense:users (single JSON blobs) are migrated
 * lazily on first use and are NEVER deleted, so rollback to the old code stays possible.
 *
 * Without REDIS_URL: production fails closed with a clear error. In development
 * only, a file-backed store (.dev-store.json, gitignored) seeded from
 * public/data/products.json is used so the site can be tested locally.
 * Set DEV_ADMIN_EMAIL + DEV_ADMIN_PASSWORD (dev only) to seed a local admin.
 */

const PRODUCTS_KEY = 'hisense:v2:products';
const USERS_KEY = 'hisense:v2:users';
const META_KEY = 'hisense:v2:meta';
const AUDIT_KEY = 'hisense:v2:audit';
const BACKUP_PREFIX = 'hisense:v2:backup:';
const LEGACY_PRODUCTS_KEY = 'hisense:products';
const LEGACY_USERS_KEY = 'hisense:users';
const USED_RESET_TOKENS_KEY = 'hisense:v2:used-reset-tokens';
const BACKUP_TTL_SECONDS = 60 * 60 * 24 * 30;
const MAX_BACKUPS = 10;
const MAX_AUDIT = 200;

export type StoreMode = 'redis' | 'dev-file';

export function storeMode(): StoreMode {
    if (process.env.REDIS_URL) return 'redis';
    if (process.env.NODE_ENV !== 'production') return 'dev-file';
    throw new Error('REDIS_URL is not configured');
}

// ─── Redis client ────────────────────────────────────────────────────────────
let redis: RedisClientType | null = null;
let connecting: Promise<RedisClientType> | null = null;
let migrated = false;

async function getRedis(): Promise<RedisClientType> {
    if (redis?.isOpen) return redis;
    if (!connecting) {
        connecting = (async () => {
            const url = process.env.REDIS_URL;
            if (!url) throw new Error('REDIS_URL is not configured');
            const client = createClient({ url });
            client.on('error', (err) => console.error('Redis error:', err.message));
            await client.connect();
            redis = client as RedisClientType;
            return redis;
        })().catch((err) => {
            connecting = null;
            throw err;
        });
    }
    return connecting;
}

function seedProductsFromFile(): StoreProduct[] {
    const dataPath = path.join(process.cwd(), 'public/data/products.json');
    if (!fs.existsSync(dataPath)) return [];
    try {
        return JSON.parse(fs.readFileSync(dataPath, 'utf-8')) as StoreProduct[];
    } catch {
        return [];
    }
}

async function ensureMigrated(client: RedisClientType): Promise<void> {
    if (migrated) return;

    const productCount = await client.hLen(PRODUCTS_KEY);
    if (productCount === 0) {
        const legacy = await client.get(LEGACY_PRODUCTS_KEY);
        let products: StoreProduct[] = [];
        if (legacy) {
            try { products = JSON.parse(legacy); } catch { products = []; }
        }
        if (products.length === 0) products = seedProductsFromFile();
        if (products.length > 0) {
            const fields: Record<string, string> = {};
            for (const p of products) if (p?.id) fields[p.id] = JSON.stringify(p);
            if (Object.keys(fields).length > 0) await client.hSet(PRODUCTS_KEY, fields);
            console.log(`Redis v2: migrated/seeded ${Object.keys(fields).length} products.`);
        }
    }

    const userCount = await client.hLen(USERS_KEY);
    if (userCount === 0) {
        const legacy = await client.get(LEGACY_USERS_KEY);
        if (legacy) {
            try {
                const users = JSON.parse(legacy) as StoreUser[];
                const fields: Record<string, string> = {};
                for (const u of users) if (u?.email) fields[u.email.toLowerCase()] = JSON.stringify(u);
                if (Object.keys(fields).length > 0) await client.hSet(USERS_KEY, fields);
                console.log(`Redis v2: migrated ${Object.keys(fields).length} users.`);
            } catch { /* keep legacy untouched */ }
        }
    }

    migrated = true;
}

async function redisReady(): Promise<RedisClientType> {
    const client = await getRedis();
    await ensureMigrated(client);
    return client;
}

// ─── Dev file store (non-production only) ────────────────────────────────────
interface DevData {
    products: StoreProduct[];
    users: StoreUser[];
    audit: AuditEntry[];
    meta: Record<string, string>;
    backups: Record<string, StoreProduct[]>;
    usedResetTokens?: string[];
}

const devGlobal = globalThis as unknown as { __hisenseDev?: DevData };
const DEV_FILE = path.join(process.cwd(), '.dev-store.json');

function devLoad(): DevData {
    if (devGlobal.__hisenseDev) return devGlobal.__hisenseDev;
    let data: DevData;
    if (fs.existsSync(DEV_FILE)) {
        try {
            data = JSON.parse(fs.readFileSync(DEV_FILE, 'utf-8'));
        } catch {
            data = { products: seedProductsFromFile(), users: [], audit: [], meta: {}, backups: {} };
        }
    } else {
        data = { products: seedProductsFromFile(), users: [], audit: [], meta: {}, backups: {} };
    }
    const devEmail = process.env.DEV_ADMIN_EMAIL?.trim().toLowerCase();
    const devPassword = process.env.DEV_ADMIN_PASSWORD;
    if (devEmail && devPassword && !data.users.some((u) => u.email.toLowerCase() === devEmail)) {
        data.users.push({
            id: 1,
            username: 'Dev Admin',
            email: devEmail,
            password: bcrypt.hashSync(devPassword, 12),
            phone: '',
            role: 'Admin',
            created_at: new Date().toISOString(),
        });
    }
    devGlobal.__hisenseDev = data;
    devSave();
    return data;
}

function devSave(): void {
    if (!devGlobal.__hisenseDev) return;
    try {
        fs.writeFileSync(DEV_FILE, JSON.stringify(devGlobal.__hisenseDev, null, 2));
    } catch (err) {
        console.error('Dev store save failed:', err);
    }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
function normalizeProduct(p: StoreProduct): StoreProduct {
    return { ...p, price: Number(p.price) };
}

function sortProducts(products: StoreProduct[]): StoreProduct[] {
    return [...products].sort((a, b) => {
        const ta = a.updated_at || a.created_at || '';
        const tb = b.updated_at || b.created_at || '';
        if (ta !== tb) return tb.localeCompare(ta);
        return a.model.localeCompare(b.model);
    });
}

async function allProducts(): Promise<StoreProduct[]> {
    if (storeMode() === 'dev-file') return devLoad().products.map(normalizeProduct);
    const client = await redisReady();
    const values = await client.hVals(PRODUCTS_KEY);
    const products: StoreProduct[] = [];
    for (const v of values) {
        try { products.push(normalizeProduct(JSON.parse(v))); } catch { /* skip corrupt */ }
    }
    return products;
}

async function writeAllProducts(products: StoreProduct[]): Promise<void> {
    if (storeMode() === 'dev-file') {
        devLoad().products = products;
        devSave();
        return;
    }
    const client = await redisReady();
    const fields: Record<string, string> = {};
    for (const p of products) fields[p.id] = JSON.stringify(p);
    const multi = client.multi().del(PRODUCTS_KEY);
    if (Object.keys(fields).length > 0) multi.hSet(PRODUCTS_KEY, fields);
    await multi.exec();
}

// ─── Products ────────────────────────────────────────────────────────────────
export async function redisGetProducts(category?: string): Promise<StoreProduct[]> {
    const products = sortProducts(await allProducts());
    if (category) {
        return products.filter((p) => p.category.toLowerCase() === category.toLowerCase());
    }
    return products;
}

export async function redisGetProductById(id: string): Promise<StoreProduct | undefined> {
    if (storeMode() === 'dev-file') {
        const found = devLoad().products.find((p) => p.id === id);
        return found ? normalizeProduct(found) : undefined;
    }
    const client = await redisReady();
    const raw = await client.hGet(PRODUCTS_KEY, id);
    if (!raw) return undefined;
    try { return normalizeProduct(JSON.parse(raw)); } catch { return undefined; }
}

export async function redisInsertProduct(product: StoreProduct): Promise<void> {
    const item = { ...product, created_at: product.created_at ?? new Date().toISOString() };
    if (storeMode() === 'dev-file') {
        devLoad().products.unshift(item);
        devSave();
        return;
    }
    const client = await redisReady();
    await client.hSet(PRODUCTS_KEY, item.id, JSON.stringify(item));
}

export async function redisUpdateProduct(id: string, updates: Partial<StoreProduct>): Promise<void> {
    const existing = await redisGetProductById(id);
    if (!existing) throw new Error('Product not found');
    const merged = { ...existing, ...updates, id, updated_at: new Date().toISOString() };
    if (storeMode() === 'dev-file') {
        const data = devLoad();
        const idx = data.products.findIndex((p) => p.id === id);
        if (idx >= 0) data.products[idx] = merged;
        devSave();
        return;
    }
    const client = await redisReady();
    await client.hSet(PRODUCTS_KEY, id, JSON.stringify(merged));
}

export async function redisDeleteProduct(id: string): Promise<void> {
    if (storeMode() === 'dev-file') {
        const data = devLoad();
        data.products = data.products.filter((p) => p.id !== id);
        devSave();
        return;
    }
    const client = await redisReady();
    await client.hDel(PRODUCTS_KEY, id);
}

export async function redisDeleteAllProducts(): Promise<void> {
    await writeAllProducts([]);
}

export async function redisBulkInsertProducts(items: StoreProduct[]): Promise<void> {
    await writeAllProducts(items.map((p) => ({ ...p, created_at: p.created_at ?? new Date().toISOString() })));
}

/**
 * Replace only the given categories. A backup snapshot is taken first and the
 * swap itself is a single MULTI, so a crash cannot half-wipe the catalog.
 */
export async function redisReplaceProductsByCategories(categories: string[], items: StoreProduct[]): Promise<void> {
    const normalized = new Set(categories.map((c) => c.toLowerCase()));
    const existing = await allProducts();
    await createBackup(existing);
    const kept = existing.filter((p) => !normalized.has(p.category.toLowerCase()));
    const merged = [
        ...kept,
        ...items.map((p) => ({ ...p, created_at: p.created_at ?? new Date().toISOString() })),
    ];
    await writeAllProducts(merged);
}

// ─── Users ───────────────────────────────────────────────────────────────────
export async function redisGetUserByEmail(email: string): Promise<StoreUser | undefined> {
    const key = email.trim().toLowerCase();
    if (storeMode() === 'dev-file') {
        return devLoad().users.find((u) => u.email.toLowerCase() === key);
    }
    const client = await redisReady();
    const raw = await client.hGet(USERS_KEY, key);
    if (!raw) return undefined;
    try { return JSON.parse(raw) as StoreUser; } catch { return undefined; }
}

export async function redisEmailExists(email: string): Promise<boolean> {
    return !!(await redisGetUserByEmail(email));
}

export async function redisInsertUser(user: Omit<StoreUser, 'id' | 'created_at'>): Promise<void> {
    const email = user.email.trim().toLowerCase();
    if (storeMode() === 'dev-file') {
        const data = devLoad();
        const nextId = data.users.length > 0 ? Math.max(...data.users.map((u) => u.id)) + 1 : 1;
        data.users.push({ ...user, email, id: nextId, created_at: new Date().toISOString() });
        devSave();
        return;
    }
    const client = await redisReady();
    const values = await client.hVals(USERS_KEY);
    let maxId = 0;
    for (const v of values) {
        try { maxId = Math.max(maxId, Number(JSON.parse(v).id) || 0); } catch { /* ignore */ }
    }
    const record: StoreUser = { ...user, email, id: maxId + 1, created_at: new Date().toISOString() };
    // NX so a race cannot overwrite an existing account.
    const added = await client.hSetNX(USERS_KEY, email, JSON.stringify(record));
    if (!added) throw new Error('Email already exists');
}

/** Sync one user record into the legacy blob so rollback to old code can log in. */
async function syncLegacyUser(client: RedisClientType, record: StoreUser): Promise<void> {
    try {
        const legacyRaw = await client.get(LEGACY_USERS_KEY);
        const legacyUsers: StoreUser[] = legacyRaw ? JSON.parse(legacyRaw) : [];
        const idx = legacyUsers.findIndex((u) => u.email.toLowerCase() === record.email);
        if (idx >= 0) legacyUsers[idx] = { ...legacyUsers[idx], ...record };
        else legacyUsers.push(record);
        await client.set(LEGACY_USERS_KEY, JSON.stringify(legacyUsers));
    } catch (err) {
        console.error('Legacy user sync failed:', err);
    }
}

/**
 * Create-or-update the admin account (password reset flow). Preserves
 * id/username/phone/created_at when the account already exists; role is
 * always forced to Admin. Writes v2 hash + legacy blob sync.
 */
export async function upsertAdminUser(email: string, passwordHash: string): Promise<StoreUser> {
    const key = email.trim().toLowerCase();
    const existing = await redisGetUserByEmail(key);
    if (storeMode() === 'dev-file') {
        const data = devLoad();
        const record: StoreUser = existing
            ? { ...existing, email: key, password: passwordHash, role: 'Admin' }
            : {
                  id: data.users.length > 0 ? Math.max(...data.users.map((u) => u.id)) + 1 : 1,
                  username: 'Admin',
                  email: key,
                  password: passwordHash,
                  phone: '',
                  role: 'Admin',
                  created_at: new Date().toISOString(),
              };
        const idx = data.users.findIndex((u) => u.email.toLowerCase() === key);
        if (idx >= 0) data.users[idx] = record;
        else data.users.push(record);
        devSave();
        return record;
    }
    const client = await redisReady();
    let id = existing?.id;
    if (!id) {
        const values = await client.hVals(USERS_KEY);
        id = values.reduce((max, v) => {
            try { return Math.max(max, Number(JSON.parse(v).id) || 0); } catch { return max; }
        }, 0) + 1;
    }
    const record: StoreUser = {
        id,
        username: existing?.username || 'Admin',
        email: key,
        password: passwordHash,
        phone: existing?.phone || '',
        role: 'Admin',
        created_at: existing?.created_at || new Date().toISOString(),
    };
    await client.hSet(USERS_KEY, key, JSON.stringify(record));
    await syncLegacyUser(client, record);
    return record;
}

/** Change an existing user's password hash (role and profile preserved). */
export async function updateUserPassword(email: string, passwordHash: string): Promise<boolean> {
    const key = email.trim().toLowerCase();
    const existing = await redisGetUserByEmail(key);
    if (!existing) return false;
    const record: StoreUser = { ...existing, email: key, password: passwordHash };
    if (storeMode() === 'dev-file') {
        const data = devLoad();
        const idx = data.users.findIndex((u) => u.email.toLowerCase() === key);
        if (idx < 0) return false;
        data.users[idx] = record;
        devSave();
        return true;
    }
    const client = await redisReady();
    await client.hSet(USERS_KEY, key, JSON.stringify(record));
    await syncLegacyUser(client, record);
    return true;
}

/**
 * Mark an admin-reset token as used. Returns true only the FIRST time a
 * given sha256(token) is seen, making reset tokens single-use.
 */
export async function consumeResetToken(tokenSha256: string): Promise<boolean> {
    if (storeMode() === 'dev-file') {
        const data = devLoad();
        data.usedResetTokens = data.usedResetTokens ?? [];
        if (data.usedResetTokens.includes(tokenSha256)) return false;
        data.usedResetTokens.push(tokenSha256);
        devSave();
        return true;
    }
    const client = await redisReady();
    const added = await client.sAdd(USED_RESET_TOKENS_KEY, tokenSha256);
    return added === 1;
}

// ─── Backups / rollback ──────────────────────────────────────────────────────
export async function createBackup(snapshot?: StoreProduct[]): Promise<string> {
    const products = snapshot ?? (await allProducts());
    const ts = new Date().toISOString();
    if (storeMode() === 'dev-file') {
        const data = devLoad();
        data.backups[ts] = products;
        const keys = Object.keys(data.backups).sort().reverse();
        for (const k of keys.slice(MAX_BACKUPS)) delete data.backups[k];
        devSave();
        return ts;
    }
    const client = await redisReady();
    await client.set(BACKUP_PREFIX + ts, JSON.stringify(products), { EX: BACKUP_TTL_SECONDS });
    const keys = (await client.keys(BACKUP_PREFIX + '*')).sort().reverse();
    if (keys.length > MAX_BACKUPS) await client.del(keys.slice(MAX_BACKUPS));
    return ts;
}

export async function listBackups(): Promise<{ ts: string; count: number }[]> {
    if (storeMode() === 'dev-file') {
        const data = devLoad();
        return Object.keys(data.backups).sort().reverse()
            .map((ts) => ({ ts, count: data.backups[ts].length }));
    }
    const client = await redisReady();
    const keys = (await client.keys(BACKUP_PREFIX + '*')).sort().reverse();
    const out: { ts: string; count: number }[] = [];
    for (const k of keys) {
        const raw = await client.get(k);
        let count = 0;
        try { count = raw ? (JSON.parse(raw) as unknown[]).length : 0; } catch { count = 0; }
        out.push({ ts: k.slice(BACKUP_PREFIX.length), count });
    }
    return out;
}

export async function rollbackLatestBackup(): Promise<{ ts: string; count: number } | null> {
    const backups = await listBackups();
    if (backups.length === 0) return null;
    const latest = backups[0].ts;
    let products: StoreProduct[] | null = null;
    if (storeMode() === 'dev-file') {
        products = devLoad().backups[latest] ?? null;
    } else {
        const client = await redisReady();
        const raw = await client.get(BACKUP_PREFIX + latest);
        if (raw) { try { products = JSON.parse(raw); } catch { products = null; } }
    }
    if (!products) return null;
    // Snapshot current state first so the rollback itself is undoable.
    await createBackup();
    await writeAllProducts(products);
    return { ts: latest, count: products.length };
}

// ─── Meta / audit ────────────────────────────────────────────────────────────
export async function getMeta(field: string): Promise<string | null> {
    if (storeMode() === 'dev-file') return devLoad().meta[field] ?? null;
    const client = await redisReady();
    return client.hGet(META_KEY, field);
}

export async function setMeta(field: string, value: string): Promise<void> {
    if (storeMode() === 'dev-file') {
        devLoad().meta[field] = value;
        devSave();
        return;
    }
    const client = await redisReady();
    await client.hSet(META_KEY, field, value);
}

export async function addAudit(action: string, actor?: string, detail?: string): Promise<void> {
    const entry: AuditEntry = { ts: new Date().toISOString(), action, actor, detail };
    try {
        if (storeMode() === 'dev-file') {
            const data = devLoad();
            data.audit.unshift(entry);
            data.audit = data.audit.slice(0, MAX_AUDIT);
            devSave();
            return;
        }
        const client = await redisReady();
        await client.lPush(AUDIT_KEY, JSON.stringify(entry));
        await client.lTrim(AUDIT_KEY, 0, MAX_AUDIT - 1);
    } catch (err) {
        console.error('Audit write failed:', err);
    }
}

export async function getAudit(limit = 20): Promise<AuditEntry[]> {
    if (storeMode() === 'dev-file') return devLoad().audit.slice(0, limit);
    const client = await redisReady();
    const rows = await client.lRange(AUDIT_KEY, 0, limit - 1);
    const out: AuditEntry[] = [];
    for (const r of rows) { try { out.push(JSON.parse(r)); } catch { /* skip */ } }
    return out;
}

// ─── Rate limiting ───────────────────────────────────────────────────────────
const devRateLimits = new Map<string, { count: number; resetAt: number }>();

export async function rateLimitHit(
    key: string,
    limit: number,
    windowSeconds: number
): Promise<{ allowed: boolean; retryAfter: number; remaining: number }> {
    if (storeMode() === 'dev-file') {
        const now = Date.now();
        const entry = devRateLimits.get(key);
        if (!entry || entry.resetAt <= now) {
            devRateLimits.set(key, { count: 1, resetAt: now + windowSeconds * 1000 });
            return { allowed: true, retryAfter: 0, remaining: limit - 1 };
        }
        entry.count += 1;
        const retryAfter = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
        return { allowed: entry.count <= limit, retryAfter, remaining: Math.max(0, limit - entry.count) };
    }
    const client = await redisReady();
    const redisKey = `hisense:v2:rl:${key}`;
    const count = await client.incr(redisKey);
    if (count === 1) await client.expire(redisKey, windowSeconds);
    const ttl = await client.ttl(redisKey);
    return {
        allowed: count <= limit,
        retryAfter: ttl > 0 ? ttl : windowSeconds,
        remaining: Math.max(0, limit - count),
    };
}
