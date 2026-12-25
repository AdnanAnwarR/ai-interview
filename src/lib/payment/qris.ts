import QRCode from 'qrcode';

// Payload QRIS statis resmi merchant (ADNAN STORE - SOFTWARE, NMID ID1026673626507)
export const DEFAULT_QRIS_STATIC_STRING =
  '00020101021126610016ID.CO.SHOPEE.WWW01189360091800245537880208245537880303UMI51440014ID.CO.QRIS.WWW0215ID10266736265070303UMI5204581753033605802ID5911Adnan Store6008PEMALANG61055236162070703A0163041541';

interface TlvEntry {
  tag: string;
  value: string;
}

/**
 * Menghitung checksum CRC16-CCITT (polynomial 0x1021, initial value 0xFFFF) sesuai standar EMVCo QRIS.
 */
export function computeCrc16Ccitt(payloadWithoutCrc: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payloadWithoutCrc.length; i++) {
    crc ^= payloadWithoutCrc.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      crc = (crc & 0x8000) !== 0 ? (crc << 1) ^ 0x1021 : crc << 1;
      crc &= 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/**
 * Mem-parse string EMVCo QRIS menjadi daftar tag-length-value.
 */
export function parseEmvTlv(payload: string): TlvEntry[] {
  const entries: TlvEntry[] = [];
  let cursor = 0;

  while (cursor + 4 <= payload.length) {
    const tag = payload.slice(cursor, cursor + 2);
    const lenStr = payload.slice(cursor + 2, cursor + 4);
    const len = Number.parseInt(lenStr, 10);

    if (Number.isNaN(len) || len < 0 || cursor + 4 + len > payload.length) {
      throw new Error(`Format TLV QRIS tidak valid pada posisi ${cursor}`);
    }

    const value = payload.slice(cursor + 4, cursor + 4 + len);
    entries.push({ tag, value });
    cursor += 4 + len;
  }

  return entries;
}

function serializeEmvTlv(entries: TlvEntry[]): string {
  return entries
    .map(({ tag, value }) => `${tag}${String(value.length).padStart(2, '0')}${value}`)
    .join('');
}

export function getBaseQrisString(): string {
  const envQris = (process.env.QRIS_STATIC_STRING || '').replace(/['"]/g, '').trim();
  return envQris || DEFAULT_QRIS_STATIC_STRING;
}

/**
 * Mengubah QRIS statis menjadi QRIS dinamis dengan nominal otomatis terisi saat di-scan.
 */
export function buildDynamicQris(amount: number, baseQris: string = getBaseQrisString()): string {
  const roundedAmount = Math.round(amount);
  if (!Number.isFinite(roundedAmount) || roundedAmount <= 0) {
    throw new Error('Nominal transaksi QRIS harus lebih besar dari 0.');
  }

  const parsed = parseEmvTlv(baseQris.trim());
  const filtered = parsed.filter((entry) => entry.tag !== '54' && entry.tag !== '63');

  const updated: TlvEntry[] = [];
  let amountInserted = false;

  for (const entry of filtered) {
    if (!amountInserted && Number.parseInt(entry.tag, 10) > 54) {
      updated.push({ tag: '54', value: String(roundedAmount) });
      amountInserted = true;
    }

    if (entry.tag === '01') {
      // Tag 01 = "12" menandakan QRIS dinamis (nominal terkunci otomatis)
      updated.push({ tag: '01', value: '12' });
    } else {
      updated.push(entry);
    }
  }

  if (!amountInserted) {
    updated.push({ tag: '54', value: String(roundedAmount) });
  }

  const payloadWithCrcTag = `${serializeEmvTlv(updated)}6304`;
  const crc = computeCrc16Ccitt(payloadWithCrcTag);
  return `${payloadWithCrcTag}${crc}`;
}

/**
 * Menghasilkan gambar QR Code dalam format Data URL (PNG base64) dari string QRIS.
 */
export async function generateQrisDataUrl(qrisString: string): Promise<string> {
  return QRCode.toDataURL(qrisString, {
    width: 340,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#1B2A41',
      light: '#FFFFFF',
    },
  });
}

export interface QrisMerchantInfo {
  merchantName: string;
  merchantCity: string;
  nmid: string;
}

/**
 * Mengambil informasi merchant (nama, kota, NMID) dari payload QRIS.
 */
export function getQrisMerchantInfo(baseQris: string = getBaseQrisString()): QrisMerchantInfo {
  try {
    const entries = parseEmvTlv(baseQris);
    const merchantName = entries.find((e) => e.tag === '59')?.value || 'Adnan Store';
    const merchantCity = entries.find((e) => e.tag === '60')?.value || 'PEMALANG';

    const tag51 = entries.find((e) => e.tag === '51')?.value || '';
    const nmid = tag51 ? parseEmvTlv(tag51).find((e) => e.tag === '02')?.value || 'ID1026673626507' : 'ID1026673626507';

    return { merchantName, merchantCity, nmid };
  } catch {
    return {
      merchantName: 'Adnan Store',
      merchantCity: 'PEMALANG',
      nmid: 'ID1026673626507',
    };
  }
}

/**
 * Mengubah nominal rupiah dalam teks notifikasi (contoh: "Rp 10.237", "Rp10.237,00", "10237")
 * menjadi angka bulat positif. Mengembalikan null jika tidak ditemukan nominal valid.
 */
export function extractAmountFromNotification(text: string): number | null {
  if (!text) return null;

  // Prioritaskan format dengan awalan "Rp"
  const rpMatch = text.match(/rp\.?\s*([0-9][0-9.,]*)/i);
  if (rpMatch?.[1]) {
    const parsed = parseIndonesianRupiah(rpMatch[1]);
    if (parsed !== null) return parsed;
  }

  // Fallback: cari angka ribuan berformat titik/koma atau angka bulat >= 1000
  const numberMatches = text.match(/\b[0-9]{1,3}(?:\.[0-9]{3})+(?:,[0-9]{1,2})?\b|\b[0-9]{4,9}\b/g);
  if (!numberMatches) return null;

  for (const candidate of numberMatches) {
    const parsed = parseIndonesianRupiah(candidate);
    if (parsed !== null) return parsed;
  }

  return null;
}

function parseIndonesianRupiah(raw: string): number | null {
  // Hapus desimal ",00" di akhir bila ada
  const withoutDecimals = raw.trim().replace(/,[0-9]{1,2}$/, '');
  const digitsOnly = withoutDecimals.replace(/[^\d]/g, '');
  if (!digitsOnly) return null;

  const value = Number.parseInt(digitsOnly, 10);
  if (!Number.isFinite(value) || value < 1000) return null;
  return value;
}

/**
 * Menghasilkan kode unik (1..999) yang belum dipakai oleh order PENDING aktif.
 */
export function pickAvailableUniqueCode(usedCodes: Set<number>): number {
  const candidates: number[] = [];
  for (let code = 1; code <= 999; code++) {
    if (!usedCodes.has(code)) {
      candidates.push(code);
    }
  }

  if (candidates.length === 0) {
    throw new Error('UNIQUE_CODE_EXHAUSTED');
  }

  // Pilih acak agar lebih aman dan tidak mudah ditebak
  const idx = Math.floor(Math.random() * candidates.length);
  return candidates[idx];
}

export function getQrisOrderExpiryMinutes(): number {
  const raw = Number.parseInt(process.env.QRIS_ORDER_EXPIRY_MINUTES || '60', 10);
  if (!Number.isFinite(raw) || raw < 5 || raw > 1440) return 60;
  return raw;
}

export function formatRupiah(amount: number): string {
  return `Rp ${Math.round(amount).toLocaleString('id-ID')}`;
}

