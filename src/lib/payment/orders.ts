import { Prisma } from '@prisma/client';
import { db } from '@/lib/db';
import { getPackageById } from '@/config/pricing';
import { sendPaymentReceiptEmail } from '@/lib/email/receipt';

export interface OrderMetadata {
  provider?: string;
  externalPaymentId?: string;
  merchantName?: string;
  merchantCity?: string;
  nmid?: string;
  dynamicQris?: boolean;
  baseAmount?: number;
  uniqueCode?: number;
  expiresAt?: string;
  customerReportedPaid?: boolean;
  customerReportedAt?: string;
  senderName?: string;
  note?: string;
  autoVerified?: boolean;
  verifiedVia?: string;
  webhookReceivedAt?: string;
  webhookText?: string;
  paidAtRemote?: string;
  receiptSentAt?: string;
  approvedBy?: string;
  approvedAt?: string;
  rejectedBy?: string;
  rejectedAt?: string;
  rejectionReason?: string;
}

export function extractOrderMetadata(payload: Prisma.JsonValue | null | undefined): OrderMetadata {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return {};
  }
  return payload as unknown as OrderMetadata;
}

/**
 * Menyetujui order PENDING secara idempoten dan menambahkan kredit/langganan PRO ke akun pembeli.
 */
export async function approveOrderAndGrantPackage(
  orderId: string,
  extraMeta: Partial<OrderMetadata> = {}
) {
  const result = await db.$transaction(async (tx) => {
    const freshOrder = await tx.order.findUnique({
      where: { id: orderId },
      include: { user: true },
    });

    if (!freshOrder) {
      throw new Error('ORDER_NOT_FOUND');
    }

    if (freshOrder.status === 'PAID') {
      return {
        alreadyPaid: true,
        order: freshOrder,
        userEmail: freshOrder.user?.email || null,
        userName: freshOrder.user?.name || null,
        mergedMeta: extractOrderMetadata(freshOrder.midtransPayload),
      };
    }

    const pkg = getPackageById(freshOrder.packageId);
    const existingMeta = extractOrderMetadata(freshOrder.midtransPayload);
    const mergedMeta: OrderMetadata = {
      ...existingMeta,
      ...extraMeta,
    };

    const paidAt = new Date();
    const updatedOrder = await tx.order.update({
      where: { id: orderId },
      data: {
        status: 'PAID',
        paidAt,
        midtransPayload: mergedMeta as unknown as Prisma.InputJsonValue,
      },
    });

    if (pkg) {
      if (pkg.type === 'credits') {
        await tx.user.update({
          where: { id: freshOrder.userId },
          data: { credits: { increment: pkg.sessions || 1 } },
        });
      } else if (pkg.type === 'subscription') {
        const currentExpiry = freshOrder.user?.subscriptionUntil
          ? new Date(freshOrder.user.subscriptionUntil)
          : null;
        const baseDate = currentExpiry && currentExpiry > new Date() ? currentExpiry : new Date();
        const daysToAdd = pkg.subscriptionDays || 30;
        const newExpiry = new Date(baseDate.getTime() + daysToAdd * 24 * 60 * 60 * 1000);

        await tx.user.update({
          where: { id: freshOrder.userId },
          data: { subscriptionUntil: newExpiry },
        });
      }
    }

    return {
      alreadyPaid: false,
      order: updatedOrder,
      userEmail: freshOrder.user?.email || null,
      userName: freshOrder.user?.name || null,
      mergedMeta,
    };
  });

  // Kirim nota pembayaran otomatis lewat Gmail setelah transaksi PAID tersimpan
  if (!result.alreadyPaid && result.userEmail && !result.mergedMeta.receiptSentAt) {
    const pkg = getPackageById(result.order.packageId);
    const packageName = pkg?.name || result.order.packageId;
    const packageSummary =
      pkg?.type === 'subscription'
        ? `Akses PRO selama ${pkg.subscriptionDays || 30} hari`
        : `+${pkg?.sessions || 1} sesi latihan wawancara`;

    try {
      const sent = await sendPaymentReceiptEmail({
        to: result.userEmail,
        customerName: result.userName,
        orderId: result.order.id,
        packageName,
        packageSummary,
        baseAmount: result.mergedMeta.baseAmount,
        uniqueCode: result.mergedMeta.uniqueCode,
        totalAmount: result.order.amount,
        paymentMethod: 'QRIS',
        merchantName: result.mergedMeta.merchantName,
        paidAt: result.order.paidAt || new Date(),
      });

      if (sent) {
        const nextMeta: OrderMetadata = {
          ...result.mergedMeta,
          receiptSentAt: new Date().toISOString(),
        };
        await db.order.update({
          where: { id: result.order.id },
          data: {
            midtransPayload: nextMeta as unknown as Prisma.InputJsonValue,
          },
        });
      }
    } catch (emailErr) {
      console.error('Gagal mengirim nota pembayaran via Gmail:', emailErr);
    }
  }

  return { alreadyPaid: result.alreadyPaid, order: result.order };
}

/**
 * Menolak order PENDING (menandai status FAILED).
 */
export async function rejectPendingOrder(
  orderId: string,
  extraMeta: Partial<OrderMetadata> = {}
) {
  return db.$transaction(async (tx) => {
    const freshOrder = await tx.order.findUnique({ where: { id: orderId } });
    if (!freshOrder) {
      throw new Error('ORDER_NOT_FOUND');
    }
    if (freshOrder.status !== 'PENDING') {
      return freshOrder;
    }

    const existingMeta = extractOrderMetadata(freshOrder.midtransPayload);
    const mergedMeta: OrderMetadata = {
      ...existingMeta,
      ...extraMeta,
    };

    return tx.order.update({
      where: { id: orderId },
      data: {
        status: 'FAILED',
        midtransPayload: mergedMeta as unknown as Prisma.InputJsonValue,
      },
    });
  });
}
