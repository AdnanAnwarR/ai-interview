/**
 * Xendit Payment Gateway Integration
 * Docs: https://developers.xendit.co/api-reference
 */

export interface CreateInvoiceParams {
  orderId: string;
  amount: number;
  customerName: string;
  customerEmail: string;
  packageName: string;
  successRedirectUrl?: string;
  failureRedirectUrl?: string;
}

export interface XenditInvoiceResult {
  invoiceId: string;
  invoiceUrl: string;
  externalId: string;
  status: string;
}

function getXenditSecretKey(): string {
  const key = process.env.XENDIT_SECRET_KEY || '';
  return key.replace(/['"]/g, '').trim();
}

export function isXenditConfigured(): boolean {
  const key = getXenditSecretKey();
  return key.length > 0;
}

/**
 * Buat Invoice Xendit
 * User akan diarahkan ke halaman pembayaran Xendit (invoiceUrl)
 */
export async function createXenditInvoice(
  params: CreateInvoiceParams
): Promise<XenditInvoiceResult> {
  const secretKey = getXenditSecretKey();
  if (!secretKey) {
    throw new Error('XENDIT_SECRET_KEY tidak dikonfigurasi.');
  }

  const authHeader = 'Basic ' + Buffer.from(secretKey + ':').toString('base64');

  const baseUrl = process.env.NEXTAUTH_URL || 'http://localhost:3000';
  const successUrl = params.successRedirectUrl || `${baseUrl}/dashboard?payment=success`;
  const failureUrl = params.failureRedirectUrl || `${baseUrl}/pricing?payment=failed`;

  const payload = {
    external_id: params.orderId,
    amount: Math.round(params.amount),
    payer_email: params.customerEmail,
    description: params.packageName,
    customer: {
      given_names: params.customerName,
      email: params.customerEmail,
    },
    success_redirect_url: successUrl,
    failure_redirect_url: failureUrl,
    currency: 'IDR',
    items: [
      {
        name: params.packageName,
        quantity: 1,
        price: Math.round(params.amount),
        category: 'Digital Service',
      },
    ],
  };

  const res = await fetch('https://api.xendit.co/v2/invoices', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: authHeader,
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(
      `Xendit API error ${res.status}: ${errBody.message || errBody.error_code || 'Unknown error'}`
    );
  }

  const data = await res.json();

  return {
    invoiceId: data.id,
    invoiceUrl: data.invoice_url,
    externalId: data.external_id,
    status: data.status,
  };
}

/**
 * Verifikasi webhook Xendit menggunakan X-CALLBACK-TOKEN header
 */
export function verifyXenditWebhook(callbackToken: string): boolean {
  const expectedToken = (process.env.XENDIT_WEBHOOK_TOKEN || '').replace(/['"]/g, '').trim();
  if (!expectedToken) return true; // skip jika tidak dikonfigurasi (dev mode)
  return callbackToken === expectedToken;
}

/**
 * Peta status Xendit ke status internal
 */
export function mapXenditStatus(
  xenditStatus: string
): 'PENDING' | 'PAID' | 'FAILED' | 'EXPIRED' {
  switch (xenditStatus?.toUpperCase()) {
    case 'PAID':
    case 'SETTLED':
      return 'PAID';
    case 'EXPIRED':
      return 'EXPIRED';
    case 'PENDING':
      return 'PENDING';
    default:
      return 'FAILED';
  }
}

/**
 * Cek status invoice Xendit langsung ke API
 */
export async function getXenditInvoiceStatus(invoiceId: string): Promise<{
  status: 'PENDING' | 'PAID' | 'FAILED' | 'EXPIRED';
  rawStatus: string;
}> {
  const secretKey = getXenditSecretKey();
  if (!secretKey) throw new Error('XENDIT_SECRET_KEY tidak dikonfigurasi.');

  const authHeader = 'Basic ' + Buffer.from(secretKey + ':').toString('base64');

  const res = await fetch(`https://api.xendit.co/v2/invoices/${invoiceId}`, {
    headers: { Authorization: authHeader },
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`Xendit invoice status error: ${res.status}`);
  }

  const data = await res.json();
  return {
    status: mapXenditStatus(data.status),
    rawStatus: data.status,
  };
}
