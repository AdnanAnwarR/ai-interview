import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { getPackageById } from '@/config/pricing';
import { getXenditInvoiceStatus, isXenditConfigured } from '@/lib/payment/xendit';
import { Prisma } from '@prisma/client';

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

    let order = await db.order.findUnique({
      where: { id: orderId },
      include: {
        user: {
          select: { credits: true, subscriptionUntil: true },
        },
      },
    });

    if (!order) {
      return NextResponse.json(
        { error: 'NOT_FOUND', message: 'Order tidak ditemukan.' },
        { status: 404 }
      );
    }

    if (order.userId !== user.id) {
      return NextResponse.json(
        { error: 'FORBIDDEN', message: 'Anda tidak memiliki hak akses ke order ini.' },
        { status: 403 }
      );
    }

    // Jika masih PENDING, cek langsung ke Xendit API (fallback jika webhook belum datang)
    if (order.status === 'PENDING' && isXenditConfigured() && order.snapToken) {
      const invoiceId = order.snapToken;
      // Skip simulasi
      if (!invoiceId.startsWith('sim_inv_')) {
        try {
          const { status: targetStatus, rawStatus } = await getXenditInvoiceStatus(invoiceId);

          if (targetStatus !== 'PENDING') {
            const pkg = getPackageById(order.packageId);

            await db.$transaction(async (tx) => {
              const freshOrder = await tx.order.findUnique({
                where: { id: orderId },
                include: { user: true },
              });
              if (!freshOrder || freshOrder.status === 'PAID') return;

              await tx.order.update({
                where: { id: orderId },
                data: {
                  status: targetStatus,
                  paidAt: targetStatus === 'PAID' ? new Date() : null,
                  midtransPayload: { xendit_status: rawStatus } as Prisma.InputJsonValue,
                },
              });

              if (targetStatus === 'PAID' && pkg && freshOrder) {
                if (pkg.type === 'credits') {
                  await tx.user.update({
                    where: { id: freshOrder.userId },
                    data: { credits: { increment: pkg.sessions || 1 } },
                  });
                } else if (pkg.type === 'subscription') {
                  const currentExpiry = freshOrder.user?.subscriptionUntil
                    ? new Date(freshOrder.user.subscriptionUntil)
                    : null;
                  const baseDate =
                    currentExpiry && currentExpiry > new Date() ? currentExpiry : new Date();
                  const daysToAdd = pkg.subscriptionDays || 30;
                  const newExpiry = new Date(
                    baseDate.getTime() + daysToAdd * 24 * 60 * 60 * 1000
                  );
                  await tx.user.update({
                    where: { id: freshOrder.userId },
                    data: { subscriptionUntil: newExpiry },
                  });
                }
              }
            });

            // Reload order terbaru
            order = (await db.order.findUnique({
              where: { id: orderId },
              include: {
                user: { select: { credits: true, subscriptionUntil: true } },
              },
            }))!;
          }
        } catch (xenditErr) {
          console.warn('Gagal cek status ke Xendit API:', xenditErr);
        }
      }
    }

    return NextResponse.json({
      orderId: order.id,
      packageId: order.packageId,
      amount: order.amount,
      status: order.status,
      createdAt: order.createdAt,
      paidAt: order.paidAt,
      userCredits: order.user.credits,
      subscriptionUntil: order.user.subscriptionUntil,
    });
  } catch (error) {
    console.error('Error checking payment order status:', error);
    return NextResponse.json(
      { error: 'INTERNAL_ERROR', message: 'Gagal memeriksa status pembayaran.' },
      { status: 500 }
    );
  }
}
