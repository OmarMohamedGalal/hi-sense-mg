import { NextRequest, NextResponse } from 'next/server';
import { createHash, timingSafeEqual } from 'crypto';
import { hashPassword } from '@/app/lib/auth';
import { upsertAdminUser, consumeResetToken, addAudit } from '@/app/lib/store';
import { checkOrigin, checkRateLimit, clientIp, readJsonBody } from '@/app/lib/security';

/**
 * One-time admin password reset.
 *
 * Fails closed unless ADMIN_RESET_TOKEN is set (>= 32 chars) in the
 * environment. The token is compared in constant time and burned on first
 * successful use (sha256 stored in Redis), so it can never be replayed.
 * Remove ADMIN_RESET_TOKEN from the environment after the reset.
 * Generic errors only; token/password are never logged.
 */
export async function POST(req: NextRequest) {
    const generic = () =>
        NextResponse.json({ error: 'Reset failed. Check the token and try again.' }, { status: 400 });

    const expected = process.env.ADMIN_RESET_TOKEN || '';
    if (expected.length < 32) {
        return NextResponse.json({ error: 'Password reset is not enabled.' }, { status: 403 });
    }

    const originError = checkOrigin(req);
    if (originError) return originError;

    try {
        const limited = await checkRateLimit(`admin-reset:${clientIp(req)}`, 5, 60 * 60);
        if (limited) return limited;

        const body = await readJsonBody(req, 4096);
        if (!body) return generic();

        const token = typeof body.token === 'string' ? body.token : '';
        const password = typeof body.password === 'string' ? body.password.slice(0, 200) : '';
        if (!token || password.length < 10) return generic();

        // Constant-time compare over fixed-length digests.
        const givenDigest = createHash('sha256').update(token).digest();
        const expectedDigest = createHash('sha256').update(expected).digest();
        if (!timingSafeEqual(givenDigest, expectedDigest)) return generic();

        // Single-use: burn the token before changing anything.
        const firstUse = await consumeResetToken(givenDigest.toString('hex'));
        if (!firstUse) return generic();

        const email = (process.env.ADMIN_RESET_EMAIL || 'admin@hisense.com').trim().toLowerCase();
        const passwordHash = await hashPassword(password); // bcrypt cost 12
        await upsertAdminUser(email, passwordHash);
        await addAudit('admin_password_reset', email, 'one-time reset token used');

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Admin reset failed:', error instanceof Error ? error.message : 'unknown');
        return generic();
    }
}
