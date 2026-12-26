import nodemailer from 'nodemailer';

export interface PaymentReceiptParams {
  to: string;
  customerName?: string | null;
  orderId: string;
  packageName: string;
  packageSummary: string;
  baseAmount?: number;
  uniqueCode?: number;
  totalAmount: number;
  paymentMethod?: string;
  merchantName?: string;
  paidAt: Date;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function formatRupiah(amount: number): string {
  return `Rp ${Math.round(amount).toLocaleString('id-ID')}`;
}

function formatDateId(date: Date): string {
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(date);
}

/**
 * Mengirim nota / bukti pembayaran resmi ke email pembeli melalui SMTP Gmail.
 * Mengembalikan true jika berhasil terkirim, false jika SMTP belum dikonfigurasi.
 */
export async function sendPaymentReceiptEmail(
  params: PaymentReceiptParams
): Promise<boolean> {
  const smtpEmail = (process.env.SMTP_EMAIL || '').replace(/['"]/g, '').trim();
  const smtpPassword = (process.env.SMTP_PASSWORD || '').replace(/['"]/g, '').trim();

  if (!smtpEmail || !smtpPassword || !params.to) {
    console.warn('SMTP_EMAIL / SMTP_PASSWORD belum dikonfigurasi atau email penerima kosong; nota tidak dikirim.');
    return false;
  }

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT || 465),
    secure: true,
    auth: {
      user: smtpEmail,
      pass: smtpPassword,
    },
  });

  const safeName = escapeHtml(params.customerName || 'Kandidat');
  const safeOrderId = escapeHtml(params.orderId);
  const safePackage = escapeHtml(params.packageName);
  const safeSummary = escapeHtml(params.packageSummary);
  const safeMerchant = escapeHtml(params.merchantName || 'Adnan Store');
  const safeMethod = escapeHtml(params.paymentMethod || 'QRIS');
  const formattedDate = `${formatDateId(params.paidAt)} WIB`;
  const appUrl = (process.env.NEXTAUTH_URL || 'https://wawancarain.my.id').replace(/\/$/, '');

  const hasUniqueCode =
    typeof params.uniqueCode === 'number' &&
    params.uniqueCode > 0 &&
    typeof params.baseAmount === 'number';

  const breakdownRows = hasUniqueCode
    ? `
      <tr>
        <td style="padding: 8px 0; color: #64748B; font-size: 13px;">Harga Paket</td>
        <td style="padding: 8px 0; color: #1B2A41; font-size: 13px; text-align: right;">${formatRupiah(params.baseAmount!)}</td>
      </tr>
      <tr>
        <td style="padding: 8px 0; color: #64748B; font-size: 13px;">Kode Unik</td>
        <td style="padding: 8px 0; color: #F26A2B; font-size: 13px; font-weight: 600; text-align: right;">+${formatRupiah(params.uniqueCode!)}</td>
      </tr>
    `
    : '';

  const html = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 580px; margin: 0 auto; padding: 28px 24px; border: 1px solid #D2E2F7; border-radius: 20px; background-color: #FAFCFF; color: #1B2A41;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px;">
        <h2 style="color: #2F67BB; margin: 0; font-size: 24px;">Wawancarain<span style="color: #F26A2B;">.</span></h2>
        <span style="display: inline-block; padding: 5px 12px; background-color: #DCFCE7; color: #15803D; font-size: 11px; font-weight: 700; border-radius: 9999px; letter-spacing: 0.5px;">LUNAS</span>
      </div>

      <p style="font-size: 15px; line-height: 1.6; margin: 0 0 8px;">Halo <strong>${safeName}</strong>,</p>
      <p style="font-size: 14px; line-height: 1.6; color: #4F637E; margin: 0 0 22px;">
        Terima kasih atas pembayaran Anda. Paket <strong>${safePackage}</strong> (${safeSummary}) telah berhasil diaktifkan di akun Wawancarain Anda. Berikut nota pembayaran resmi Anda:
      </p>

      <div style="background-color: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 16px; padding: 18px 20px; margin-bottom: 22px;">
        <p style="margin: 0 0 12px; font-size: 12px; font-weight: 700; color: #2F67BB; text-transform: uppercase; letter-spacing: 0.5px;">Nota Pembayaran</p>
        <table style="width: 100%; border-collapse: collapse;">
          <tr>
            <td style="padding: 8px 0; color: #64748B; font-size: 13px;">No. Order</td>
            <td style="padding: 8px 0; color: #1B2A41; font-size: 13px; font-family: monospace; text-align: right;">${safeOrderId}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #64748B; font-size: 13px;">Tanggal Bayar</td>
            <td style="padding: 8px 0; color: #1B2A41; font-size: 13px; text-align: right;">${formattedDate}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #64748B; font-size: 13px;">Metode</td>
            <td style="padding: 8px 0; color: #1B2A41; font-size: 13px; text-align: right;">${safeMethod} (${safeMerchant})</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #64748B; font-size: 13px;">Paket</td>
            <td style="padding: 8px 0; color: #1B2A41; font-size: 13px; font-weight: 600; text-align: right;">${safePackage}</td>
          </tr>
          ${breakdownRows}
          <tr>
            <td colspan="2" style="border-top: 1px dashed #CBD5E1; padding-top: 12px;"></td>
          </tr>
          <tr>
            <td style="padding: 4px 0; color: #1B2A41; font-size: 15px; font-weight: 700;">Total Dibayar</td>
            <td style="padding: 4px 0; color: #2F67BB; font-size: 18px; font-weight: 800; text-align: right;">${formatRupiah(params.totalAmount)}</td>
          </tr>
        </table>
      </div>

      <div style="text-align: center; margin: 24px 0;">
        <a href="${appUrl}/payments/${encodeURIComponent(params.orderId)}/receipt" style="display: inline-block; padding: 12px 24px; background-color: #FFFFFF; color: #2F67BB; border: 1px solid #2F67BB; text-decoration: none; font-weight: 700; border-radius: 9999px; font-size: 13px; margin-bottom: 10px;">
          Unduh Bukti Pembayaran (PDF)
        </a>
        <br />
        <a href="${appUrl}/dashboard" style="display: inline-block; padding: 13px 28px; background-color: #F26A2B; color: #FFFFFF; text-decoration: none; font-weight: 700; border-radius: 9999px; font-size: 14px;">
          Mulai Latihan Wawancara
        </a>
      </div>

      <hr style="border: none; border-top: 1px solid #E2E8F0; margin: 20px 0;" />
      <p style="font-size: 11px; color: #94A3B8; line-height: 1.5; margin: 0;">
        Email ini adalah nota pembayaran otomatis dari Wawancarain. Simpan email ini sebagai bukti transaksi yang sah. Jika ada kendala, balas email ini atau hubungi tim kami.
      </p>
    </div>
  `;

  await transporter.sendMail({
    from: `"Wawancarain." <${smtpEmail}>`,
    to: params.to,
    subject: `Nota Pembayaran Lunas — ${params.orderId} (${params.packageName})`,
    html,
  });

  return true;
}
