import { NextRequest, NextResponse } from 'next/server';
import { comparePassword, hashPassword } from '@/app/lib/auth';
import { updateUserPassword, addAudit } from '@/app/lib/store';
import { requireAdmin, checkRateLimit, clientIp, readJsonBody } from '@/app/lib/security';

/** Logged-in admin changes their own password (current password required). */
export async function POST(req: NextRequest) {
    const auth = await requireAdmin(req);
    if ('error' in auth) return auth.error;
    const admin = auth.user;

    try {
        const limited = await checkRateLimit(`change-password:${clientIp(req)}`, 5, 60 * 60);
        if (limited) return limited;

        const body = await readJsonBody(req, 4096);
        if (!body) return NextResponse.json({ error: 'Invalid request' }, { status: 400 });

        const currentPassword =
            typeof body.currentPassword === 'string' ? body.currentPassword.slice(0, 200) : '';
        const newPassword =
            typeof body.newPassword === 'string' ? body.newPassword.slice(0, 200) : '';

        if (!currentPassword || newPassword.length < 10) {
            return NextResponse.json(
                { error: 'New password must be at least 10 characters.' },
                { status: 400 }
            );
        }
        if (newPassword === currentPassword) {
            return NextResponse.json(
                { error: 'New password must be different from the current one.' },
                { status: 400 }
            );
        }

        const matches = await comparePassword(currentPassword, admin.password);
        if (!matches) {
            return NextResponse.json({ error: 'Current password is wrong.' }, { status: 400 });
        }

        const passwordHash = await hashPassword(newPassword); // bcrypt cost 12
        const updated = await updateUserPassword(admin.email, passwordHash);
        if (!updated) {
            return NextResponse.json({ error: 'Password change failed.' }, { status: 500 });
        }
        await addAudit('admin_password_change', admin.email, 'changed from dashboard');

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Change password failed:', error instanceof Error ? error.message : 'unknown');
        return NextResponse.json({ error: 'Password change failed.' }, { status: 500 });
    }
}
