import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const { email, token, newPassword, confirmPassword } = body;

    if (!email || !token || !newPassword) {
      return NextResponse.json(
        { error: 'Data pemulihan tidak lengkap.' },
        { status: 400 }
      );
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const cleanToken = String(token).trim();
    const cleanPassword = String(newPassword).trim();

    if (cleanPassword.length < 6) {
      return NextResponse.json(
        { error: 'Kata sandi baru minimal 6 karakter.' },
        { status: 400 }
      );
    }

    if (confirmPassword && cleanPassword !== String(confirmPassword).trim()) {
      return NextResponse.json(
        { error: 'Konfirmasi kata sandi tidak cocok.' },
        { status: 400 }
      );
    }

    // Verifikasi token di database
    const verification = await db.verificationToken.findFirst({
      where: {
        identifier: cleanEmail,
        token: cleanToken,
      },
    });

    if (!verification) {
      return NextResponse.json(
        { error: 'Tautan reset kata sandi tidak valid atau sudah pernah digunakan.' },
        { status: 400 }
      );
    }

    if (new Date() > new Date(verification.expires)) {
      await db.verificationToken.deleteMany({
        where: { identifier: cleanEmail, token: cleanToken },
      });
      return NextResponse.json(
        { error: 'Tautan reset kata sandi sudah kedaluwarsa. Silakan ajukan ulang.' },
        { status: 400 }
      );
    }

    // Perbarui kata sandi user
    await db.user.update({
      where: { email: cleanEmail },
      data: { password: cleanPassword },
    });

    // Hapus token yang sudah terpakai
    await db.verificationToken.deleteMany({
      where: { identifier: cleanEmail },
    });

    return NextResponse.json({
      success: true,
      message: 'Kata sandi Anda berhasil diperbarui! Silakan masuk dengan kata sandi baru.',
    });
  } catch (err) {
    console.error('Reset password error:', err);
    return NextResponse.json(
      { error: 'Gagal memperbarui kata sandi.' },
      { status: 500 }
    );
  }
}
