import { NextRequest, NextResponse } from 'next/server';
import { emailExists, insertUser } from '@/app/lib/store';
import { hashPassword } from '@/app/lib/auth';
import { checkOrigin, checkRateLimit, clientIp, cleanString, readJsonBody } from '@/app/lib/security';

/**
 * Normal-user registration is open by default (customers log in to use the
 * cart / WhatsApp checkout). Role is always forced to 'User' server-side.
 * Set ALLOW_REGISTRATION=false as a kill switch to close it again.
 * Create the admin with: npm run create-admin (see README).
 */
export async function POST(req: NextRequest) {
    if (process.env.ALLOW_REGISTRATION === 'false') {
        return NextResponse.json({ error: 'Registration is closed' }, { status: 403 });
    }
    const originError = checkOrigin(req);
    if (originError) return originError;

    try {
        const limited = await checkRateLimit(`register:${clientIp(req)}`, 5, 60 * 60);
        if (limited) return limited;

        const body = await readJsonBody(req, 4096);
        if (!body) return NextResponse.json({ error: 'Invalid request' }, { status: 400 });

        const username = cleanString(body.username, 60);
        const email = cleanString(body.email, 254).toLowerCase();
        const phone = cleanString(body.phone, 24).replace(/[\s()\-]/g, '').replace(/^0020/, '+20');
        const password = typeof body.password === 'string' ? body.password.slice(0, 200) : '';

        const errors: Record<string, string> = {};
        if (username.length < 3) errors.username = 'Username must be at least 3 characters';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Invalid email format';
        if (!/^[0-9+]{10,15}$/.test(phone)) errors.phone = 'Invalid phone number (10-15 digits)';
        if (password.length < 8) errors.password = 'Password must be at least 8 characters';
        if (Object.keys(errors).length > 0) {
            return NextResponse.json({ error: 'Validation failed', details: errors }, { status: 400 });
        }

        if (await emailExists(email)) {
            return NextResponse.json(
                { error: 'Validation failed', details: { email: 'Email already exists' } },
                { status: 400 }
            );
        }

        await insertUser({
            username,
            email,
            password: await hashPassword(password),
            phone,
            role: 'User',
        });
        return NextResponse.json({ success: true, message: 'User registered successfully!' }, { status: 201 });
    } catch (error) {
        console.error('Registration API error:', error);
        return NextResponse.json({ error: 'Registration failed.' }, { status: 500 });
    }
}
