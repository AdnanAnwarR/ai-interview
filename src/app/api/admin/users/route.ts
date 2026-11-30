import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';

export async function PATCH(req: NextRequest) {
  try {
    const admin = await getCurrentUser();
    if (!admin || admin.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'FORBIDDEN', message: 'Akses ditolak. Khusus Admin.' },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const { userId, action, creditsDelta, proDays, role } = body;

    if (!userId || !action) {
      return NextResponse.json({ error: 'userId dan action wajib diisi.' }, { status: 400 });
    }

    const targetUser = await db.user.findUnique({ where: { id: userId } });
    if (!targetUser) {
      return NextResponse.json({ error: 'Pengguna tidak ditemukan.' }, { status: 404 });
    }

    if (action === 'add-credits') {
      const amount = Number(creditsDelta) || 1;
      await db.user.update({
        where: { id: userId },
        data: { credits: { increment: amount } },
      });
    } else if (action === 'grant-pro') {
      const days = Number(proDays) || 30;
      const base =
        targetUser.subscriptionUntil && new Date(targetUser.subscriptionUntil) > new Date()
          ? new Date(targetUser.subscriptionUntil)
          : new Date();
      const nextExpiry = new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
      await db.user.update({
        where: { id: userId },
        data: { subscriptionUntil: nextExpiry },
      });
    } else if (action === 'revoke-pro') {
      await db.user.update({
        where: { id: userId },
        data: { subscriptionUntil: null },
      });
    } else if (action === 'set-role') {
      if (role !== 'USER' && role !== 'ADMIN') {
        return NextResponse.json({ error: 'Role tidak valid.' }, { status: 400 });
      }
      await db.user.update({
        where: { id: userId },
        data: { role },
      });
    } else {
      return NextResponse.json({ error: 'Action tidak dikenal.' }, { status: 400 });
    }

    return NextResponse.json({ success: true, message: 'Data pengguna berhasil diperbarui.' });
  } catch (err) {
    console.error('Admin user update error:', err);
    return NextResponse.json({ error: 'Gagal memperbarui pengguna.' }, { status: 500 });
  }
}
