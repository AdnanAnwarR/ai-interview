/**
 * Icyriel Services Payment Gateway API (Dynamic QRIS)
 * Base URL default: https://api.icyriel.id
 * Auth header: X-SERVICE-KEY: <ICYRIEL_SERVICE_KEY>
 */

export interface IcyrielCreatePaymentParams {
  amount: number;
  reference: string;
  expiresInMs?: number;
}

export interface IcyrielCreatePaymentData {
  id: string;
  reference: string;
  base_amount: number;
  unique_offset: number;
  unique_amount: number;
  status: string;
  expires_at: string;
  qris_string: string;
}

export interface IcyrielPaymentStatusData {
  id: string;
  reference: string;
  unique_amount: number;
  status: string;
  transaction: unknown;
  paid_at: string | null;
}

const DEFAULT_ICYRIEL_BASE_URL = 'https://api.icyriel.id';
const DEFAULT_EXPIRES_IN_MS = 15 * 60 * 1000; // 15 menit

export function getIcyrielBaseUrl(): string {
  const raw = (process.env.ICYRIEL_API_BASE_URL || DEFAULT_ICYRIEL_BASE_URL)
    .replace(/['"]/g, '')
    .trim()
    .replace(/\/+$/, '');
  return raw || DEFAULT_ICYRIEL_BASE_URL;
}

export function getIcyrielServiceKey(): string {
  return (process.env.ICYRIEL_SERVICE_KEY || '').replace(/['"]/g, '').trim();
}

export function isIcyrielConfigured(): boolean {
  return getIcyrielServiceKey().length > 0;
}

/**
 * Membuat tagihan QRIS dinamis baru via POST /api/services/v1/payments
 */
export async function createIcyrielPayment(
  params: IcyrielCreatePaymentParams
): Promise<IcyrielCreatePaymentData> {
  const serviceKey = getIcyrielServiceKey();
  if (!serviceKey) {
    throw new Error('ICYRIEL_SERVICE_KEY belum dikonfigurasi.');
  }

  const baseUrl = getIcyrielBaseUrl();
  const res = await fetch(`${baseUrl}/api/services/v1/payments`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'X-SERVICE-KEY': serviceKey,
    },
    body: JSON.stringify({
      amount: Math.round(params.amount),
      reference: params.reference,
      expires_in_ms: params.expiresInMs ?? DEFAULT_EXPIRES_IN_MS,
    }),
    cache: 'no-store',
  });

  const rawText = await res.text().catch(() => '');
  let json: Record<string, unknown> | null = null;
  try {
    json = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : null;
  } catch {
    json = null;
  }

  const data =
    json?.data && typeof json.data === 'object' && !Array.isArray(json.data)
      ? (json.data as Record<string, unknown>)
      : null;

  if (!res.ok || !json?.success || !data?.id || !data?.qris_string) {
    const cfRay = res.headers.get('cf-ray') || '-';
    const contentType = res.headers.get('content-type') || '-';
    const snippet = rawText.replace(/\s+/g, ' ').trim().slice(0, 280);
    const errMsg =
      (json && typeof json.message === 'string' && json.message) ||
      (json && typeof json.error === 'string' && json.error) ||
      `HTTP ${res.status}`;
    const detail = json && typeof json.detail === 'string' ? ` | detail=${json.detail}` : '';
    throw new Error(
      `Gagal membuat tagihan QRIS di Icyriel PG: ${errMsg}${detail} | url=${baseUrl} | status=${res.status} | cf-ray=${cfRay} | ct=${contentType} | body=${snippet}`
    );
  }

  return data as unknown as IcyrielCreatePaymentData;
}

/**
 * Mengecek mutasi & status pembayaran QRIS via GET /api/services/v1/payments/:id
 * Patokan lunas: data.status === "PAID"
 */
export async function getIcyrielPaymentStatus(
  paymentId: string
): Promise<IcyrielPaymentStatusData> {
  const serviceKey = getIcyrielServiceKey();
  if (!serviceKey) {
    throw new Error('ICYRIEL_SERVICE_KEY belum dikonfigurasi.');
  }

  const baseUrl = getIcyrielBaseUrl();
  const res = await fetch(
    `${baseUrl}/api/services/v1/payments/${encodeURIComponent(paymentId)}`,
    {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'X-SERVICE-KEY': serviceKey,
      },
      cache: 'no-store',
    }
  );

  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success || !json?.data) {
    const errMsg =
      (json && typeof json.message === 'string' && json.message) ||
      (json && typeof json.error === 'string' && json.error) ||
      `HTTP ${res.status}`;
    throw new Error(`Gagal memeriksa status Icyriel PG: ${errMsg}`);
  }

  return json.data as IcyrielPaymentStatusData;
}

/**
 * Membatalkan tagihan QRIS yang belum dibayar via POST /api/services/v1/payments/:id/cancel
 */
export async function cancelIcyrielPayment(paymentId: string): Promise<void> {
  const serviceKey = getIcyrielServiceKey();
  if (!serviceKey) return;

  const baseUrl = getIcyrielBaseUrl();
  await fetch(
    `${baseUrl}/api/services/v1/payments/${encodeURIComponent(paymentId)}/cancel`,
    {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'X-SERVICE-KEY': serviceKey,
      },
      cache: 'no-store',
    }
  ).catch(() => {});
}
