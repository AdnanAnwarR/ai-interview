import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { db } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { extractOrderMetadata } from '@/lib/payment/orders';

const confirmSchema = z.object({
  senderName: z.string().trim().max(100).optional(),
  note: z.string().trim().max(250).optional(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ orderId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: 'UNAUTHORIZED', message: 'Anda harus masuk terlebih dahulu.' },
        { status: 401 }
      );
    }

    const { orderId } = await params;
    const order = await db.order.findUnique({ where: { id: orderId } });

    if (!order) {
      return NextResponse.json(
        { error: 'NOT_FOUND', message: 'Order tidak ditemukan.' },
        { status: 404 }
      );
    }

    if (order.userId !== user.id) {
      return NextResponse.json(
        { error: 'FORBIDDEN', message: 'Akses ditolak.' },
        { status: 403 }
      );
    }

    if (order.status === 'PAID') {
      return NextResponse.json({
        success: true,
        orderId: order.id,
        status: 'PAID',
        customerReportedPaid: true,
        message: 'Pembayaran sudah diverifikasi dan paket telah aktif.',
      });
    }

    if (order.status !== 'PENDING') {
      return NextResponse.json(
        { error: 'INVALID_STATUS', message: 'Order ini sudah dibatalkan atau kedaluwarsa.' },
        { status: 400 }
      );
    }

    const rawBody = await req.json().catch(() => ({}));
    const parsed = confirmSchema.safeParse(rawBody);
    const senderName = parsed.success ? parsed.data.senderName : undefined;
    const note = parsed.success ? parsed.data.note : undefined;

    const existingMeta = extractOrderMetadata(order.midtransPayload);
    const updatedMeta = {
      ...existingMeta,
      customerReportedPaid: true,
      customerReportedAt: new Date().toISOString(),
      ...(senderName ? { senderName } : {}),
      ...(note ? { note } : {}),
    };

    await db.order.update({
      where: { id: orderId },
      data: {
        midtransPayload: updatedMeta as unknown as Prisma.InputJsonValue,
      },
    });

    return NextResponse.json({
      success: true,
      orderId: order.id,
      status: 'PENDING',
      customerReportedPaid: true,
      message: 'Konfirmasi pembayaran dikirim. Menunggu persetujuan Admin.',
    });
  } catch (error) {
    console.error('Error confirming QRIS payment:', error);
    return NextResponse.json(
      { error: 'INTERNAL_ERROR', message: 'Gagal mengirim konfirmasi pembayaran.' },
      { status: 500 }
    );
  }
}
