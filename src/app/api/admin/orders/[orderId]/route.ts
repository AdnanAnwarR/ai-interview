import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth';
import {
  approveOrderAndGrantPackage,
  rejectPendingOrder,
} from '@/lib/payment/orders';

const adminOrderActionSchema = z.object({
  action: z.enum(['approve', 'reject']),
  reason: z.string().trim().max(250).optional(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ orderId: string }> }
) {
  try {
    const admin = await getCurrentUser();
    if (!admin || admin.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'FORBIDDEN', message: 'Akses ditolak. Khusus Admin.' },
        { status: 403 }
      );
    }

    const { orderId } = await params;
    const body = await req.json().catch(() => ({}));
    const parsed = adminOrderActionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'VALIDATION_ERROR', message: 'Action tidak valid.' },
        { status: 400 }
      );
    }

    const { action, reason } = parsed.data;
    const actor = admin.email || admin.id;
    const nowIso = new Date().toISOString();

    if (action === 'approve') {
      const result = await approveOrderAndGrantPackage(orderId, {
        approvedBy: actor,
        approvedAt: nowIso,
      });

      return NextResponse.json({
        success: true,
        orderId,
        status: result.order.status,
        alreadyPaid: result.alreadyPaid,
        message: result.alreadyPaid
          ? 'Order ini sudah berstatus PAID sebelumnya.'
          : 'Pembayaran disetujui! Kredit/PRO pembeli telah diaktifkan.',
      });
    }

    const rejected = await rejectPendingOrder(orderId, {
      rejectedBy: actor,
      rejectedAt: nowIso,
      ...(reason ? { rejectionReason: reason } : {}),
    });

    return NextResponse.json({
      success: true,
      orderId,
      status: rejected.status,
      message: 'Order ditandai sebagai FAILED / ditolak.',
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'ORDER_NOT_FOUND') {
      return NextResponse.json(
        { error: 'NOT_FOUND', message: 'Order tidak ditemukan.' },
        { status: 404 }
      );
    }
    console.error('Admin order action error:', error);
    return NextResponse.json(
      { error: 'INTERNAL_ERROR', message: 'Gagal memperbarui status order.' },
      { status: 500 }
    );
  }
}
