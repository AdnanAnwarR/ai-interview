import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { extractOrderMetadata } from '@/lib/payment/orders';

export async function GET(
  _req: NextRequest,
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

    const order = await db.order.findUnique({
      where: { id: orderId },
      include: {
        user: { select: { credits: true, subscriptionUntil: true } },
      },
    });

    if (!order) {
      return NextResponse.json({ error: 'NOT_FOUND', message: 'Order tidak ditemukan.' }, { status: 404 });
    }

    if (order.userId !== user.id && user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'FORBIDDEN', message: 'Akses ditolak.' }, { status: 403 });
    }

    const meta = extractOrderMetadata(order.midtransPayload);

    return NextResponse.json({
      orderId: order.id,
      packageId: order.packageId,
      amount: order.amount,
      status: order.status,
      customerReportedPaid: Boolean(meta.customerReportedPaid),
      customerReportedAt: meta.customerReportedAt || null,
      senderName: meta.senderName || null,
      createdAt: order.createdAt,
      paidAt: order.paidAt,
      userCredits: order.user.credits,
      subscriptionUntil: order.user.subscriptionUntil,
    });
  } catch (error) {
    console.error('Error checking payment status:', error);
    return NextResponse.json(
      { error: 'INTERNAL_ERROR', message: 'Gagal memeriksa status pembayaran.' },
      { status: 500 }
    );
  }
}
