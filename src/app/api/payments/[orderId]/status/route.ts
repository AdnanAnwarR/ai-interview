import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { getPackageById } from '@/config/pricing';
import {
  approveOrderAndGrantPackage,
  extractOrderMetadata,
  rejectPendingOrder,
} from '@/lib/payment/orders';
import {
  getIcyrielPaymentStatus,
  isIcyrielConfigured,
} from '@/lib/payment/icyriel';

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
        user: { select: { name: true, email: true, credits: true, subscriptionUntil: true } },
      },
    });

    if (!order) {
      return NextResponse.json({ error: 'NOT_FOUND', message: 'Order tidak ditemukan.' }, { status: 404 });
    }

    if (order.userId !== user.id && user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'FORBIDDEN', message: 'Akses ditolak.' }, { status: 403 });
    }

    let meta = extractOrderMetadata(order.midtransPayload);

    // Jika order dibuat lewat Icyriel PG dan masih PENDING, cek status real-time ke API Icyriel
    if (
      order.status === 'PENDING' &&
      meta.provider === 'ICYRIEL_PG' &&
      meta.externalPaymentId &&
      isIcyrielConfigured()
    ) {
      try {
        const remote = await getIcyrielPaymentStatus(meta.externalPaymentId);
        const remoteStatus = remote.status?.toUpperCase();

        if (remote.status === 'PAID' || remoteStatus === 'PAID') {
          await approveOrderAndGrantPackage(order.id, {
            autoVerified: true,
            verifiedVia: 'ICYRIEL_PG',
            ...(remote.paid_at ? { paidAtRemote: remote.paid_at } : {}),
          });

          const refreshed = await db.order.findUnique({
            where: { id: orderId },
            include: { user: { select: { name: true, email: true, credits: true, subscriptionUntil: true } } },
          });
          if (refreshed) {
            order = refreshed;
            meta = extractOrderMetadata(order.midtransPayload);
          }
        } else if (['EXPIRED', 'CANCELLED', 'CANCELED', 'FAILED'].includes(remoteStatus)) {
          await rejectPendingOrder(order.id, {
            rejectionReason: `Status gateway: ${remote.status}`,
          });

          const refreshed = await db.order.findUnique({
            where: { id: orderId },
            include: { user: { select: { name: true, email: true, credits: true, subscriptionUntil: true } } },
          });
          if (refreshed) {
            order = refreshed;
            meta = extractOrderMetadata(order.midtransPayload);
          }
        }
      } catch (pgErr) {
        console.warn('Gagal memeriksa status Icyriel PG:', pgErr);
      }
    }

    const pkg = getPackageById(order.packageId);
    const packageSummary =
      pkg?.type === 'subscription'
        ? `Akses PRO selama ${pkg.subscriptionDays || 30} hari`
        : `+${pkg?.sessions || 1} sesi latihan wawancara`;

    return NextResponse.json({
      orderId: order.id,
      packageId: order.packageId,
      packageName: pkg?.name || order.packageId,
      packageSummary,
      baseAmount: meta.baseAmount ?? null,
      uniqueCode: meta.uniqueCode ?? null,
      amount: order.amount,
      status: order.status,
      provider: meta.provider || 'QRIS_MERCHANT',
      merchantName: meta.merchantName || 'Adnan Store',
      nmid: meta.nmid || null,
      autoVerified: Boolean(meta.autoVerified),
      customerName: order.user.name || null,
      customerEmail: order.user.email || null,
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
