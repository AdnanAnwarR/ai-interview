import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import nodemailer from 'nodemailer';
import { db } from '@/lib/db';

export const maxDuration = 30;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const rawEmail = body?.email;

    if (!rawEmail || typeof rawEmail !== 'string') {
      return NextResponse.json(
        { error: 'Alamat email wajib diisi.' },
        { status: 400 }
      );
    }

    const email = rawEmail.trim().toLowerCase();

    const user = await db.user.findUnique({
      where: { email },
    });

    if (!user) {
      return NextResponse.json(
        { error: 'Alamat email tersebut belum terdaftar di sistem kami.' },
        { status: 404 }
      );
    }

    const smtpEmail = (process.env.SMTP_EMAIL || '').replace(/['"]/g, '').trim();
    const smtpPassword = (process.env.SMTP_PASSWORD || '').replace(/['"]/g, '').trim();

    if (!smtpEmail || !smtpPassword) {
      return NextResponse.json(
        {
          error:
            'Layanan pengiriman email belum dikonfigurasi. Silakan isi SMTP_EMAIL dan SMTP_PASSWORD (App Password Gmail) di file .env.local.',
        },
        { status: 503 }
      );
    }

    // Hapus token lama jika ada
    await db.verificationToken.deleteMany({
      where: { identifier: email },
    });

    // Buat token reset password yang aman berlaku selama 1 jam
    const token = crypto.randomBytes(32).toString('hex');
    const expires = new Date(Date.now() + 60 * 60 * 1000);

    await db.verificationToken.create({
      data: {
        identifier: email,
        token,
        expires,
      },
    });

    const origin = process.env.NEXTAUTH_URL || req.nextUrl.origin || 'http://localhost:3000';
    const cleanOrigin = origin.replace(/\/$/, '');
    const resetLink = `${cleanOrigin}/reset-password?token=${encodeURIComponent(token)}&email=${encodeURIComponent(email)}`;

    // Kirim email melalui SMTP Gmail / Nodemailer
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: Number(process.env.SMTP_PORT || 465),
      secure: true,
      auth: {
        user: smtpEmail,
        pass: smtpPassword,
      },
    });

    await transporter.sendMail({
      from: `"Wawancarain." <${smtpEmail}>`,
      to: email,
      subject: 'Pemulihan Kata Sandi Akun Wawancarain',
      html: `
        <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #D2E2F7; border-radius: 16px; background-color: #FAFCFF; color: #1B2A41;">
          <h2 style="color: #2F67BB; margin-top: 0;">Wawancarain<span style="color: #F26A2B;">.</span></h2>
          <p style="font-size: 15px; line-height: 1.6;">Halo <strong>${user.name || 'Kandidat'}</strong>,</p>
          <p style="font-size: 14px; line-height: 1.6; color: #4F637E;">
            Kami menerima permintaan untuk mengatur ulang kata sandi akun Wawancarain Anda (<strong>${email}</strong>).
            Klik tombol di bawah ini untuk membuka formulir pembaruan kata sandi:
          </p>
          <div style="text-align: center; margin: 28px 0;">
            <a href="${resetLink}" style="display: inline-block; padding: 14px 28px; background-color: #F26A2B; color: #ffffff; text-decoration: none; font-weight: bold; border-radius: 9999px; font-size: 14px;">
              Perbarui Kata Sandi Saya
            </a>
          </div>
          <p style="font-size: 12px; color: #64748B; line-height: 1.5;">
            Jika tombol di atas tidak berfungsi, salin dan tempel tautan berikut ke browser Anda:<br/>
            <a href="${resetLink}" style="color: #2F67BB; word-break: break-all;">${resetLink}</a>
          </p>
          <hr style="border: none; border-top: 1px solid #E2E8F0; margin: 20px 0;" />
          <p style="font-size: 11px; color: #94A3B8; margin: 0;">
            Tautan ini berlaku selama 1 jam. Jika Anda tidak merasa meminta reset kata sandi, abaikan email ini.
          </p>
        </div>
      `,
    });

    return NextResponse.json({
      success: true,
      message: `Tautan pemulihan kata sandi telah dikirim ke email ${email}. Silakan periksa Kotak Masuk (Inbox) atau folder Spam Gmail Anda.`,
    });
  } catch (err) {
    console.error('Forgot password email error:', err);
    return NextResponse.json(
      { error: 'Gagal mengirim email pemulihan. Pastikan konfigurasi SMTP_EMAIL & SMTP_PASSWORD sudah benar.' },
      { status: 500 }
    );
  }
}
