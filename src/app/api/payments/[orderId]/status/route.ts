import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { getPackageById } from '@/config/pricing';
import { isMidtransProduction } from '@/lib/payment/midtrans';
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
          select: {
            credits: true,
            subscriptionUntil: true,
          },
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

    // Jika order masih PENDING, cek langsung ke API Status Midtrans (penting untuk localhost & webhook fallback)
    if (order.status === 'PENDING') {
      const rawServerKey = (process.env.MIDTRANS_SERVER_KEY || '').replace(/['"]/g, '').trim();
      const isProduction = isMidtransProduction();

      if (rawServerKey && !rawServerKey.includes('placeholder') && !order.snapToken?.startsWith('snap_sim_')) {
        try {
          const midtransBaseUrl = isProduction
            ? 'https://api.midtrans.com'
            : 'https://api.sandbox.midtrans.com';
          const authHeader = Buffer.from(`${rawServerKey}:`).toString('base64');

          const mtRes = await fetch(`${midtransBaseUrl}/v2/${orderId}/status`, {
            headers: {
              Accept: 'application/json',
              Authorization: `Basic ${authHeader}`,
            },
            cache: 'no-store',
          });

          if (mtRes.ok) {
            const mtData = await mtRes.json();
            const txStatus = mtData.transaction_status;
            const fraudStatus = mtData.fraud_status;

            let targetStatus: 'PENDING' | 'PAID' | 'FAILED' | 'EXPIRED' = 'PENDING';
            if (
              txStatus === 'settlement' ||
              (txStatus === 'capture' && (!fraudStatus || fraudStatus === 'accept'))
            ) {
              targetStatus = 'PAID';
            } else if (txStatus === 'expire') {
              targetStatus = 'EXPIRED';
            } else if (['deny', 'cancel', 'failure'].includes(txStatus)) {
              targetStatus = 'FAILED';
            }

            if (targetStatus !== 'PENDING') {
              const pkg = getPackageById(order.packageId);

              await db.$transaction(async (tx) => {
                // Pastikan idempoten: cek ulang status order di dalam transaksi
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
                    midtransPayload: mtData as Prisma.InputJsonValue,
                  },
                });

                if (targetStatus === 'PAID' && pkg) {
                  if (pkg.type === 'credits') {
                    await tx.user.update({
                      where: { id: freshOrder.userId },
                      data: {
                        credits: {
                          increment: pkg.sessions || 1,
                        },
                      },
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
                      data: {
                        subscriptionUntil: newExpiry,
                      },
                    });
                  }
                }
              });

              // Muat ulang order terbaru
              order = (await db.order.findUnique({
                where: { id: orderId },
                include: {
                  user: {
                    select: {
                      credits: true,
                      subscriptionUntil: true,
                    },
                  },
                },
              }))!;
            }
          }
        } catch (mtErr) {
          console.warn('Gagal memeriksa status ke Midtrans API:', mtErr);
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
