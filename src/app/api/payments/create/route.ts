import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { checkRateLimit } from '@/lib/ratelimit';
import { getPackageById } from '@/config/pricing';
import { createXenditInvoice, isXenditConfigured } from '@/lib/payment/xendit';

export const maxDuration = 30;

const createPaymentSchema = z.object({
  packageId: z.string().trim().min(1, 'Package ID wajib diisi'),
});

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: 'UNAUTHORIZED', message: 'Anda harus masuk terlebih dahulu untuk melakukan pembelian.' },
        { status: 401 }
      );
    }

    // Rate limiting per pengguna dan per IP
    const ip = req.headers.get('x-forwarded-for') || '127.0.0.1';
    const rateLimitIp = await checkRateLimit(`payment:ip:${ip}`, 10, 60);
    const rateLimitUser = await checkRateLimit(`payment:user:${user.id}`, 10, 60);

    if (!rateLimitIp.success || !rateLimitUser.success) {
      return NextResponse.json(
        { error: 'RATE_LIMIT_EXCEEDED', message: 'Terlalu banyak permintaan pembayaran. Silakan coba lagi nanti.' },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parseResult = createPaymentSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', details: parseResult.error.flatten() },
        { status: 400 }
      );
    }

    const { packageId } = parseResult.data;

    // Hitung harga di server - JANGAN percaya harga dari klien
    const pkg = getPackageById(packageId);
    if (!pkg) {
      return NextResponse.json(
        { error: 'PACKAGE_NOT_FOUND', message: 'Paket yang dipilih tidak ditemukan.' },
        { status: 404 }
      );
    }

    // Buat order_id unik
    const orderId = `ORDER-${Date.now()}-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;

    // Buat Order di database dengan status PENDING
    const order = await db.order.create({
      data: {
        id: orderId,
        userId: user.id,
        packageId: pkg.id,
        amount: pkg.price,
        status: 'PENDING',
      },
    });

    let invoiceUrl = '';
    let invoiceId = '';

    if (isXenditConfigured()) {
      try {
        const xenditRes = await createXenditInvoice({
          orderId,
          amount: pkg.price,
          customerName: user.name || 'Kandidat Wawancarain',
          customerEmail: user.email || 'kandidat@wawancarain.id',
          packageName: pkg.name,
        });

        invoiceUrl = xenditRes.invoiceUrl;
        invoiceId = xenditRes.invoiceId;
      } catch (xenditErr) {
        console.error('Xendit Invoice API error:', xenditErr);
        // Hapus order yang gagal dibuat di Xendit
        await db.order.delete({ where: { id: order.id } }).catch(() => {});
        return NextResponse.json(
          { error: 'PAYMENT_GATEWAY_ERROR', message: 'Gagal membuat sesi pembayaran. Silakan coba lagi.' },
          { status: 502 }
        );
      }
    } else {
      // Mode simulasi untuk development
      invoiceId = `sim_inv_${Date.now()}`;
      invoiceUrl = `/dashboard?payment=simulated&orderId=${orderId}`;
    }

    // Simpan invoiceId ke snapToken field (reuse field yang sudah ada)
    await db.order.update({
      where: { id: order.id },
      data: { snapToken: invoiceId },
    });

    return NextResponse.json({
      success: true,
      orderId: order.id,
      invoiceUrl,
      amount: pkg.price,
      package: {
        id: pkg.id,
        name: pkg.name,
        type: pkg.type,
      },
    });
  } catch (error) {
    console.error('Error creating payment:', error);
    return NextResponse.json(
      { error: 'INTERNAL_ERROR', message: 'Gagal membuat sesi pembayaran.' },
      { status: 500 }
    );
  }
}
