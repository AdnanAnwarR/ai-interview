import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { approveOrderAndGrantPackage } from '@/lib/payment/orders';
import {
  extractAmountFromNotification,
  getQrisOrderExpiryMinutes,
} from '@/lib/payment/qris';

function verifyWebhookSecret(req: NextRequest, expectedSecret: string): boolean {
  const headerSecret = req.headers.get('x-qris-webhook-secret')?.trim() || '';
  const authHeader = req.headers.get('authorization')?.trim() || '';
  const bearerSecret = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';

  const provided = headerSecret || bearerSecret;
  if (!provided) return false;

  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expectedSecret, 'utf8');
  if (a.length !== b.length) return false;

  return crypto.timingSafeEqual(a, b);
}

/**
 * Webhook penerima notifikasi QRIS masuk (dari Android Notification Listener seperti MacroDroid/Tasker
 * atau pembaca email notifikasi Shopee Partner).
 *
 * Contoh payload JSON yang didukung:
 * - { "amount": 10237 }
 * - { "text": "Pembayaran QRIS diterima sebesar Rp 10.237" }
 * - { "title": "Shopee Partner", "message": "Kamu menerima Rp 10.237" }
 */
export async function POST(req: NextRequest) {
  try {
    const expectedSecret = (process.env.QRIS_WEBHOOK_SECRET || '')
      .replace(/['"]/g, '')
      .trim();

    if (!expectedSecret) {
      return NextResponse.json(
        {
          error: 'WEBHOOK_NOT_CONFIGURED',
          message: 'QRIS_WEBHOOK_SECRET belum dikonfigurasi di environment server.',
        },
        { status: 503 }
      );
    }

    if (!verifyWebhookSecret(req, expectedSecret)) {
      return NextResponse.json(
        { error: 'UNAUTHORIZED', message: 'Secret webhook tidak valid.' },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { error: 'INVALID_BODY', message: 'Body harus berupa JSON yang valid.' },
        { status: 400 }
      );
    }

    const record = body as Record<string, unknown>;
    const rawTextParts = [
      typeof record.title === 'string' ? record.title : '',
      typeof record.text === 'string' ? record.text : '',
      typeof record.message === 'string' ? record.message : '',
      typeof record.body === 'string' ? record.body : '',
    ].filter(Boolean);
    const rawText = rawTextParts.join(' | ').trim();

    let detectedAmount: number | null = null;
    if (typeof record.amount === 'number' && Number.isFinite(record.amount)) {
      const rounded = Math.round(record.amount);
      detectedAmount = rounded >= 1000 ? rounded : null;
    } else if (typeof record.amount === 'string') {
      detectedAmount = extractAmountFromNotification(record.amount);
    }

    if (detectedAmount === null && rawText) {
      detectedAmount = extractAmountFromNotification(rawText);
    }

    if (detectedAmount === null) {
      return NextResponse.json(
        {
          error: 'INVALID_AMOUNT',
          message: 'Nominal rupiah tidak ditemukan dalam payload notifikasi.',
        },
        { status: 400 }
      );
    }

    const expiryMinutes = getQrisOrderExpiryMinutes();
    const cutoff = new Date(Date.now() - expiryMinutes * 60 * 1000);

    const pendingMatches = await db.order.findMany({
      where: {
        status: 'PENDING',
        amount: detectedAmount,
        createdAt: { gte: cutoff },
      },
      orderBy: { createdAt: 'desc' },
      take: 5,
    });

    if (pendingMatches.length === 0) {
      return NextResponse.json({
        success: true,
        matched: false,
        amount: detectedAmount,
        message: 'Tidak ada order PENDING aktif dengan nominal tersebut.',
      });
    }

    if (pendingMatches.length > 1) {
      return NextResponse.json({
        success: true,
        matched: false,
        ambiguous: true,
        amount: detectedAmount,
        message:
          'Ditemukan lebih dari satu order PENDING aktif dengan nominal yang sama. Silakan verifikasi manual di /admin.',
      });
    }

    const targetOrder = pendingMatches[0];
    const result = await approveOrderAndGrantPackage(targetOrder.id, {
      autoVerified: true,
      verifiedVia: 'QRIS_WEBHOOK',
      webhookReceivedAt: new Date().toISOString(),
      ...(rawText ? { webhookText: rawText.slice(0, 240) } : {}),
    });

    return NextResponse.json({
      success: true,
      matched: true,
      orderId: targetOrder.id,
      amount: detectedAmount,
      status: result.order.status,
      alreadyPaid: result.alreadyPaid,
      message: result.alreadyPaid
        ? 'Order sudah berstatus PAID sebelumnya.'
        : 'Pembayaran cocok! Paket pembeli telah diaktifkan otomatis.',
    });
  } catch (error) {
    console.error('QRIS webhook error:', error);
    return NextResponse.json(
      { error: 'INTERNAL_ERROR', message: 'Gagal memproses webhook QRIS.' },
      { status: 500 }
    );
  }
}
