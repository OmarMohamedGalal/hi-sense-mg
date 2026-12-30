import { NextRequest, NextResponse } from 'next/server';
import { getUserByEmail, addAudit } from '@/app/lib/store';
import { comparePassword, dummyCompare, signToken, getCookieConfig } from '@/app/lib/auth';
import { checkOrigin, checkRateLimit, clientIp, cleanString, readJsonBody } from '@/app/lib/security';

export async function POST(req: NextRequest) {
    const originError = checkOrigin(req);
    if (originError) return originError;

    try {
        const body = await readJsonBody(req, 4096);
        if (!body) return NextResponse.json({ error: 'Invalid request' }, { status: 400 });

        const email = cleanString(body.email, 254).toLowerCase();
        const password = typeof body.password === 'string' ? body.password.slice(0, 200) : '';
        if (!email || !password) {
            return NextResponse.json({ error: 'Email and password are required' }, { status: 400 });
        }

        const limited = await checkRateLimit(`login:${clientIp(req)}:${email}`, 10, 15 * 60);
        if (limited) return limited;

        const user = await getUserByEmail(email);
        // Generic error + dummy compare: no user enumeration, no timing oracle.
        const passwordMatch = user
            ? await comparePassword(password, user.password)
            : (await dummyCompare(password), false);

        if (!user || !passwordMatch) {
            return NextResponse.json({ error: 'Invalid email or password' }, { status: 401 });
        }

        const payload = {
            id: user.id,
            username: user.username,
            email: user.email,
            role: user.role,
            phone: user.phone,
        };
        const token = await signToken(payload);
        await addAudit('login', user.email);

        const response = NextResponse.json({ success: true, user: payload });
        response.cookies.set(getCookieConfig(token));
        return response;
    } catch (error) {
        console.error('Login API error:', error);
        return NextResponse.json({ error: 'Login failed. Please try again.' }, { status: 500 });
    }
}
