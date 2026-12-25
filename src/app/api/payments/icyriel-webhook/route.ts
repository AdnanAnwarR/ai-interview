import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import {
  approveOrderAndGrantPackage,
  extractOrderMetadata,
} from '@/lib/payment/orders';
import {
  getIcyrielPaymentStatus,
  isIcyrielConfigured,
} from '@/lib/payment/icyriel';

/**
 * Webhook penerima notifikasi pelunasan otomatis dari Icyriel Services PG.
 * URL: https://wawancarain.my.id/api/payments/icyriel-webhook
 *
 * Demi keamanan, setiap notifikasi akan diverifikasi ulang langsung ke
 * GET /api/services/v1/payments/:id menggunakan X-SERVICE-KEY sebelum order
 * ditandai PAID dan kredit/PRO diaktifkan.
 */
export async function POST(req: NextRequest) {
  try {
    if (!isIcyrielConfigured()) {
      return NextResponse.json(
        {
          error: 'ICYRIEL_NOT_CONFIGURED',
          message: 'ICYRIEL_SERVICE_KEY belum dikonfigurasi di server.',
        },
        { status: 503 }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { error: 'INVALID_BODY', message: 'Body harus berupa JSON yang valid.' },
        { status: 400 }
      );
    }

    const root = body as Record<string, unknown>;
    const dataObj =
      root.data && typeof root.data === 'object' && !Array.isArray(root.data)
        ? (root.data as Record<string, unknown>)
        : root;

    const paymentId =
      (typeof dataObj.id === 'string' && dataObj.id.trim()) ||
      (typeof dataObj.payment_id === 'string' && dataObj.payment_id.trim()) ||
      (typeof root.payment_id === 'string' && root.payment_id.trim()) ||
      '';

    const reference =
      (typeof dataObj.reference === 'string' && dataObj.reference.trim()) ||
      (typeof dataObj.order_id === 'string' && dataObj.order_id.trim()) ||
      (typeof root.reference === 'string' && root.reference.trim()) ||
      '';

    if (!paymentId && !reference) {
      return NextResponse.json(
        {
          error: 'PAYLOAD_INCOMPLETE',
          message: 'Payload webhook tidak memuat id pembayaran atau reference order.',
        },
        { status: 400 }
      );
    }

    let order = reference
      ? await db.order.findUnique({ where: { id: reference } })
      : null;

    if (!order && paymentId) {
      const candidates = await db.order.findMany({
        where: {
          status: 'PENDING',
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      });

      order =
        candidates.find(
          (o) => extractOrderMetadata(o.midtransPayload).externalPaymentId === paymentId
        ) || null;
    }

    if (!order) {
      return NextResponse.json(
        {
          success: true,
          matched: false,
          message: 'Order tidak ditemukan di database lokal.',
        },
        { status: 200 }
      );
    }

    if (order.status === 'PAID') {
      return NextResponse.json({
        success: true,
        matched: true,
        alreadyPaid: true,
        orderId: order.id,
        status: 'PAID',
      });
    }

    const meta = extractOrderMetadata(order.midtransPayload);
    const remotePaymentId = paymentId || meta.externalPaymentId || '';
    if (!remotePaymentId) {
      return NextResponse.json(
        {
          success: true,
          matched: false,
          message: 'Order lokal tidak memiliki externalPaymentId Icyriel.',
        },
        { status: 200 }
      );
    }

    // Verifikasi ulang ke API Icyriel (zero-trust terhadap payload webhook)
    const remote = await getIcyrielPaymentStatus(remotePaymentId);
    const remoteStatus = remote.status?.toUpperCase();

    if (remote.status !== 'PAID' && remoteStatus !== 'PAID') {
      return NextResponse.json({
        success: true,
        matched: true,
        orderId: order.id,
        status: remote.status,
        message: 'Pembayaran belum berstatus PAID di server Icyriel.',
      });
    }

    const result = await approveOrderAndGrantPackage(order.id, {
      autoVerified: true,
      verifiedVia: 'ICYRIEL_WEBHOOK',
      externalPaymentId: remotePaymentId,
      webhookReceivedAt: new Date().toISOString(),
      ...(remote.paid_at ? { paidAtRemote: remote.paid_at } : {}),
    });

    return NextResponse.json({
      success: true,
      matched: true,
      orderId: order.id,
      status: result.order.status,
      alreadyPaid: result.alreadyPaid,
      message: result.alreadyPaid
        ? 'Order sudah berstatus PAID sebelumnya.'
        : 'Pembayaran terverifikasi via Icyriel! Paket pembeli telah diaktifkan.',
    });
  } catch (error) {
    console.error('Icyriel webhook error:', error);
    return NextResponse.json(
      { error: 'INTERNAL_ERROR', message: 'Gagal memproses webhook Icyriel.' },
      { status: 500 }
    );
  }
}
