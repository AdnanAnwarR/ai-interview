import { NextResponse } from 'next/server';

export async function POST() {
  return NextResponse.json(
    {
      error: 'WEBHOOK_NOT_USED',
      message:
        'Pembayaran menggunakan QRIS Merchant dan diverifikasi melalui dashboard Admin.',
    },
    { status: 410 }
  );
}
