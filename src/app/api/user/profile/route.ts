import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';

const FOUR_DAYS_MS = 4 * 24 * 60 * 60 * 1000;

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user || !user.email) {
      return NextResponse.json(
        { error: 'UNAUTHORIZED', message: 'Anda harus masuk terlebih dahulu.' },
        { status: 401 }
      );
    }

    const dbUser = await db.user.findUnique({
      where: { email: user.email },
    });

    if (!dbUser) {
      return NextResponse.json({ error: 'User tidak ditemukan.' }, { status: 404 });
    }

    const now = new Date();
    const lastCredit = dbUser.lastFreeCreditAt ? new Date(dbUser.lastFreeCreditAt) : new Date(dbUser.createdAt);
    const isSubscribed = Boolean(
      dbUser.subscriptionUntil && new Date(dbUser.subscriptionUntil) > now
    );

    let credits = dbUser.credits ?? 1;
    let lastCreditDate = lastCredit;

    // Cek apakah 4 hari telah lewat untuk menambah 1 kredit gratis baru
    if (now.getTime() - lastCredit.getTime() >= FOUR_DAYS_MS) {
      const updated = await db.user.update({
        where: { id: dbUser.id },
        data: {
          credits: credits < 1 ? 1 : credits + 1,
          lastFreeCreditAt: now,
        },
      });
      credits = updated.credits;
      lastCreditDate = updated.lastFreeCreditAt || now;
    }

    const nextFreeCreditAt = new Date(lastCreditDate.getTime() + FOUR_DAYS_MS);
    const msUntilNext = Math.max(0, nextFreeCreditAt.getTime() - now.getTime());
    const daysUntilNext = Math.ceil(msUntilNext / (24 * 60 * 60 * 1000));
    const hoursUntilNext = Math.ceil(msUntilNext / (60 * 60 * 1000));

    const proDaysRemaining =
      isSubscribed && dbUser.subscriptionUntil
        ? Math.max(
            0,
            Math.ceil((new Date(dbUser.subscriptionUntil).getTime() - now.getTime()) / (24 * 60 * 60 * 1000))
          )
        : 0;

    return NextResponse.json({
      id: dbUser.id,
      name: dbUser.name || '',
      email: dbUser.email,
      image: dbUser.image || null,
      credits,
      plan: isSubscribed ? 'pro' : 'free',
      subscriptionUntil: dbUser.subscriptionUntil,
      proDaysRemaining,
      lastFreeCreditAt: lastCreditDate,
      nextFreeCreditAt,
      daysUntilNext,
      hoursUntilNext,
    });
  } catch (err: unknown) {
    console.error('Profile GET error:', err);
    return NextResponse.json({ error: 'Gagal memuat profil.' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user || !user.email) {
      return NextResponse.json(
        { error: 'UNAUTHORIZED', message: 'Anda harus masuk terlebih dahulu.' },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const { action, name, image, newPassword, confirmPassword } = body;

    const dbUser = await db.user.findUnique({
      where: { email: user.email },
    });

    if (!dbUser) {
      return NextResponse.json({ error: 'User tidak ditemukan.' }, { status: 404 });
    }

    const updateData: Record<string, unknown> = {};

    // 1. Ubah Nama
    if (typeof name === 'string' && name.trim()) {
      updateData.name = name.trim();
    }

    // 2. Ubah / Hapus Foto Profil (Gambar)
    if (action === 'update-image' || image !== undefined) {
      // image bisa berupa string base64 / URL gambar, atau null/empty string untuk menghapus
      if (image === null || image === '') {
        updateData.image = null;
      } else if (typeof image === 'string') {
        // Validasi format data URL / HTTP URL
        if (image.startsWith('data:image/') || image.startsWith('http://') || image.startsWith('https://')) {
          updateData.image = image;
        } else {
          return NextResponse.json(
            { error: 'Format gambar tidak didukung. Mohon gunakan format PNG, JPG, atau WebP.' },
            { status: 400 }
          );
        }
      }
    }

    // 3. Ganti Password
    if (action === 'change-password' || newPassword) {
      if (!newPassword || typeof newPassword !== 'string') {
        return NextResponse.json(
          { error: 'Kata sandi baru tidak boleh kosong.' },
          { status: 400 }
        );
      }

      const cleanPassword = newPassword.trim();
      if (cleanPassword.length < 6) {
        return NextResponse.json(
          { error: 'Kata sandi baru minimal harus 6 karakter.' },
          { status: 400 }
        );
      }

      if (confirmPassword && cleanPassword !== confirmPassword.trim()) {
        return NextResponse.json(
          { error: 'Konfirmasi kata sandi tidak cocok.' },
          { status: 400 }
        );
      }

      updateData.password = cleanPassword;
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(
        { message: 'Tidak ada perubahan yang dikirim.' },
        { status: 200 }
      );
    }

    const updated = await db.user.update({
      where: { email: user.email },
      data: updateData,
    });

    return NextResponse.json({
      success: true,
      message: 'Profil berhasil diperbarui.',
      user: {
        id: updated.id,
        name: updated.name,
        email: updated.email,
        image: updated.image,
      },
    });
  } catch (err: unknown) {
    console.error('Profile PATCH error:', err);
    return NextResponse.json({ error: 'Gagal memperbarui profil.' }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const user = await getCurrentUser();
    if (!user || !user.email) {
      return NextResponse.json(
        { error: 'UNAUTHORIZED', message: 'Anda harus masuk terlebih dahulu.' },
        { status: 401 }
      );
    }

    const dbUser = await db.user.findUnique({
      where: { email: user.email },
    });

    if (!dbUser) {
      return NextResponse.json({ error: 'User tidak ditemukan.' }, { status: 404 });
    }

    if (dbUser.role === 'ADMIN') {
      return NextResponse.json(
        { error: 'Akun Admin tidak dapat dihapus melalui halaman profil.' },
        { status: 403 }
      );
    }

    // Bersihkan token verifikasi jika ada, lalu hapus user (cascade ke sesi, wawancara, order)
    if (dbUser.email) {
      await db.verificationToken.deleteMany({
        where: { identifier: dbUser.email },
      });
    }

    await db.user.delete({
      where: { id: dbUser.id },
    });

    return NextResponse.json({
      success: true,
      message: 'Akun Anda berhasil dihapus secara permanen.',
    });
  } catch (err: unknown) {
    console.error('Profile DELETE error:', err);
    return NextResponse.json({ error: 'Gagal menghapus akun.' }, { status: 500 });
  }
}
