import { NextRequest, NextResponse } from 'next/server';
import { getClearCookieConfig } from '@/app/lib/auth';
import { checkOrigin } from '@/app/lib/security';

export async function POST(req: NextRequest) {
    const originError = checkOrigin(req);
    if (originError) return originError;
    const response = NextResponse.json({ success: true, message: 'Logged out successfully' });
    response.cookies.set(getClearCookieConfig());
    return response;
}
