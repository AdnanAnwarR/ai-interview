import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { verifyXenditWebhook, mapXenditStatus } from '@/lib/payment/xendit';
import { getPackageById } from '@/config/pricing';
import { Prisma } from '@prisma/client';

export async function POST(req: NextRequest) {
  try {
    // Verifikasi X-CALLBACK-TOKEN dari Xendit
    const callbackToken = req.headers.get('x-callback-token') || '';
    if (!verifyXenditWebhook(callbackToken)) {
      return NextResponse.json(
        { error: 'INVALID_TOKEN', message: 'Callback token tidak valid.' },
        { status: 403 }
      );
    }

    const body = await req.json();

    // Xendit Invoice callback payload
    const {
      external_id,   // = orderId kita
      status,        // PAID | EXPIRED | PENDING
      paid_amount,
    } = body;

    if (!external_id || !status) {
      return NextResponse.json(
        { error: 'PAYLOAD_INCOMPLETE', message: 'Parameter notifikasi Xendit tidak lengkap.' },
        { status: 400 }
      );
    }

    // Cari Order di database berdasarkan external_id (= orderId)
    const order = await db.order.findUnique({
      where: { id: external_id },
      include: { user: true },
    });

    if (!order) {
      return NextResponse.json(
        { error: 'ORDER_NOT_FOUND', message: `Order ${external_id} tidak ditemukan.` },
        { status: 404 }
      );
    }

    // IDEMPOTEN: Jangan memproses ulang jika order sudah PAID
    if (order.status === 'PAID') {
      return NextResponse.json({
        status: 'OK',
        message: 'Order sudah diproses sebelumnya (idempoten).',
      });
    }

    const targetStatus = mapXenditStatus(status);
    const pkg = getPackageById(order.packageId);

    // Proses dalam satu transaksi database atomik
    await db.$transaction(async (tx) => {
      // 1. Perbarui status order
      await tx.order.update({
        where: { id: order.id },
        data: {
          status: targetStatus,
          paidAt: targetStatus === 'PAID' ? new Date() : null,
          midtransPayload: body as Prisma.InputJsonValue,
        },
      });

      // 2. Jika PAID, tambah kredit atau perpanjang langganan
      if (targetStatus === 'PAID' && pkg) {
        if (pkg.type === 'credits') {
          await tx.user.update({
            where: { id: order.userId },
            data: {
              credits: { increment: pkg.sessions || 1 },
            },
          });
        } else if (pkg.type === 'subscription') {
          const currentExpiry = order.user?.subscriptionUntil
            ? new Date(order.user.subscriptionUntil)
            : null;
          const baseDate =
            currentExpiry && currentExpiry > new Date() ? currentExpiry : new Date();
          const daysToAdd = pkg.subscriptionDays || 30;
          const newExpiry = new Date(baseDate.getTime() + daysToAdd * 24 * 60 * 60 * 1000);

          await tx.user.update({
            where: { id: order.userId },
            data: { subscriptionUntil: newExpiry },
          });
        }
      }
    });

    return NextResponse.json({
      status: 'OK',
      orderId: order.id,
      paymentStatus: targetStatus,
      paidAmount: paid_amount,
    });
  } catch (error) {
    console.error('Xendit notification error:', error);
    return NextResponse.json(
      { error: 'INTERNAL_ERROR', message: 'Gagal memproses webhook Xendit.' },
      { status: 500 }
    );
  }
}
