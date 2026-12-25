import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { db } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { checkRateLimit } from '@/lib/ratelimit';
import { getPackageById } from '@/config/pricing';
import {
  buildDynamicQris,
  formatRupiah,
  generateQrisDataUrl,
  getQrisMerchantInfo,
  getQrisOrderExpiryMinutes,
  pickAvailableUniqueCode,
} from '@/lib/payment/qris';
import type { OrderMetadata } from '@/lib/payment/orders';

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

    const pkg = getPackageById(packageId);
    if (!pkg) {
      return NextResponse.json(
        { error: 'PACKAGE_NOT_FOUND', message: 'Paket yang dipilih tidak ditemukan.' },
        { status: 404 }
      );
    }

    const expiryMinutes = getQrisOrderExpiryMinutes();
    const cutoff = new Date(Date.now() - expiryMinutes * 60 * 1000);
    const expiresAt = new Date(Date.now() + expiryMinutes * 60 * 1000);

    // Cari nominal PENDING aktif agar kode unik tidak bentrok
    const activeOrders = await db.order.findMany({
      where: {
        status: 'PENDING',
        createdAt: { gte: cutoff },
        amount: {
          gte: pkg.price + 1,
          lte: pkg.price + 999,
        },
      },
      select: { amount: true },
    });

    const usedCodes = new Set<number>(
      activeOrders.map((o) => o.amount - pkg.price).filter((c) => c >= 1 && c <= 999)
    );
    const uniqueCode = pickAvailableUniqueCode(usedCodes);
    const totalAmount = pkg.price + uniqueCode;

    const orderId = `ORDER-${Date.now()}-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
    const qrisString = buildDynamicQris(totalAmount);
    const qrImageUrl = await generateQrisDataUrl(qrisString);
    const merchantInfo = getQrisMerchantInfo();

    const metadata: OrderMetadata = {
      provider: 'QRIS_MERCHANT',
      merchantName: merchantInfo.merchantName,
      merchantCity: merchantInfo.merchantCity,
      nmid: merchantInfo.nmid,
      dynamicQris: true,
      baseAmount: pkg.price,
      uniqueCode,
      expiresAt: expiresAt.toISOString(),
      customerReportedPaid: false,
    };

    const order = await db.order.create({
      data: {
        id: orderId,
        userId: user.id,
        packageId: pkg.id,
        amount: totalAmount,
        status: 'PENDING',
        snapToken: qrisString,
        midtransPayload: metadata as unknown as Prisma.InputJsonValue,
      },
    });

    return NextResponse.json({
      success: true,
      paymentMethod: 'QRIS',
      orderId: order.id,
      baseAmount: pkg.price,
      uniqueCode,
      amount: totalAmount,
      formattedAmount: formatRupiah(totalAmount),
      expiresAt: expiresAt.toISOString(),
      qrisString,
      qrImageUrl,
      merchantName: merchantInfo.merchantName,
      merchantCity: merchantInfo.merchantCity,
      nmid: merchantInfo.nmid,
      package: {
        id: pkg.id,
        name: pkg.name,
        type: pkg.type,
        sessions: pkg.sessions,
        subscriptionDays: pkg.subscriptionDays,
      },
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'UNIQUE_CODE_EXHAUSTED') {
      return NextResponse.json(
        {
          error: 'BUSY',
          message: 'Terlalu banyak transaksi PENDING saat ini. Silakan coba lagi beberapa menit.',
        },
        { status: 503 }
      );
    }
    console.error('Error creating QRIS payment:', error);
    return NextResponse.json(
      { error: 'INTERNAL_ERROR', message: 'Gagal membuat pembayaran QRIS.' },
      { status: 500 }
    );
  }
}
