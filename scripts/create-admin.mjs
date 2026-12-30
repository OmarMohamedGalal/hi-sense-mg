/**
 * Create or reset the admin account (public registration is closed).
 *
 * Usage (values come from your shell env, never commit them):
 *   REDIS_URL=... ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='long-password' \
 *     node scripts/create-admin.mjs
 * Or with an env file:  node --env-file=.env.local scripts/create-admin.mjs
 *
 * Writes the v2 users hash and also syncs the legacy users blob so a rollback
 * to the old code can still log in.
 */
import { createClient } from 'redis';
import bcrypt from 'bcryptjs';

const url = process.env.REDIS_URL;
const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD || '';
const username = process.env.ADMIN_USERNAME || 'Admin';

if (!url) { console.error('REDIS_URL is required'); process.exit(1); }
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { console.error('ADMIN_EMAIL is invalid'); process.exit(1); }
if (password.length < 10) { console.error('ADMIN_PASSWORD must be at least 10 characters'); process.exit(1); }

const client = createClient({ url });
client.on('error', (err) => console.error('Redis error:', err.message));
await client.connect();

const hash = await bcrypt.hash(password, 12);

// v2 hash
const existingRaw = await client.hGet('hisense:v2:users', email);
let id = existingRaw ? JSON.parse(existingRaw).id : null;
if (!id) {
    const values = await client.hVals('hisense:v2:users');
    id = values.reduce((max, v) => Math.max(max, Number(JSON.parse(v).id) || 0), 0) + 1;
}
const record = {
    id,
    username,
    email,
    password: hash,
    phone: process.env.ADMIN_PHONE || '',
    role: 'Admin',
    created_at: existingRaw ? JSON.parse(existingRaw).created_at : new Date().toISOString(),
};
await client.hSet('hisense:v2:users', email, JSON.stringify(record));

// Legacy blob sync (rollback safety)
const legacyRaw = await client.get('hisense:users');
const legacyUsers = legacyRaw ? JSON.parse(legacyRaw) : [];
const idx = legacyUsers.findIndex((u) => u.email.toLowerCase() === email);
if (idx >= 0) legacyUsers[idx] = { ...legacyUsers[idx], ...record };
else legacyUsers.push(record);
await client.set('hisense:users', JSON.stringify(legacyUsers));

await client.quit();
console.log(`Admin ready: ${email} (id ${id})`);
