import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/app/lib/auth';
import { getUserByEmail } from '@/app/lib/store';

export async function GET(req: NextRequest) {
    try {
        const payload = await getCurrentUser(req);
        if (!payload) return NextResponse.json({ user: null });
        // Re-check the account still exists; a deleted user loses the session.
        const user = await getUserByEmail(payload.email);
        if (!user || user.id !== payload.id) return NextResponse.json({ user: null });
        return NextResponse.json({
            user: {
                id: user.id,
                username: user.username,
                email: user.email,
                role: user.role,
                phone: user.phone,
            },
        });
    } catch {
        return NextResponse.json({ user: null });
    }
}
