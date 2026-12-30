import { SignJWT, jwtVerify } from 'jose';
import bcrypt from 'bcryptjs';
import type { NextRequest } from 'next/server';
import type { JWTPayload } from './types';

export type { JWTPayload };

const COOKIE_NAME = 'hisense_session';
const ISSUER = 'hi-sense-mg';
const AUDIENCE = 'hi-sense-mg-admin';
export const SESSION_MAX_AGE = 60 * 60 * 24; // 24h

/**
 * Fail closed: there is NO fallback secret. The old hardcoded fallback was in a
 * public repo, so anyone could forge an Admin token. If JWT_SECRET is missing
 * or too short we refuse to sign, and verification returns null.
 */
function getSecret(): Uint8Array {
    const secret = process.env.JWT_SECRET;
    if (!secret || secret.length < 32) {
        throw new Error('JWT_SECRET must be set and at least 32 characters long');
    }
    return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, 12);
}

export async function comparePassword(password: string, hash: string): Promise<boolean> {
    try {
        return await bcrypt.compare(password, hash);
    } catch {
        return false;
    }
}

// Dummy hash so login timing does not reveal whether an email exists.
let dummyHash: string | null = null;
export async function dummyCompare(password: string): Promise<void> {
    if (!dummyHash) dummyHash = await bcrypt.hash('dummy-password-for-timing', 12);
    await bcrypt.compare(password, dummyHash).catch(() => false);
}

export async function signToken(payload: JWTPayload): Promise<string> {
    return new SignJWT({ ...payload })
        .setProtectedHeader({ alg: 'HS256' })
        .setIssuer(ISSUER)
        .setAudience(AUDIENCE)
        .setSubject(String(payload.id))
        .setIssuedAt()
        .setExpirationTime('24h')
        .sign(getSecret());
}

export async function verifyToken(token: string): Promise<JWTPayload | null> {
    try {
        const { payload } = await jwtVerify(token, getSecret(), {
            issuer: ISSUER,
            audience: AUDIENCE,
            algorithms: ['HS256'],
        });
        if (
            typeof payload.id !== 'number' ||
            typeof payload.email !== 'string' ||
            typeof payload.role !== 'string'
        ) {
            return null;
        }
        return {
            id: payload.id,
            username: String(payload.username ?? ''),
            email: payload.email,
            role: payload.role,
            phone: String(payload.phone ?? ''),
        };
    } catch {
        return null;
    }
}

export async function getCurrentUser(req: NextRequest): Promise<JWTPayload | null> {
    const token = req.cookies.get(COOKIE_NAME)?.value;
    if (!token) return null;
    return verifyToken(token);
}

export function getCookieConfig(token: string) {
    return {
        name: COOKIE_NAME,
        value: token,
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict' as const,
        maxAge: SESSION_MAX_AGE,
        path: '/',
    };
}

export function getClearCookieConfig() {
    return {
        name: COOKIE_NAME,
        value: '',
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict' as const,
        maxAge: 0,
        path: '/',
    };
}
