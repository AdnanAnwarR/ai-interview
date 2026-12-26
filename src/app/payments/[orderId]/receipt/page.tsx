'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Loader2,
  Printer,
  AlertCircle,
} from 'lucide-react';
import { AppHeader } from '@/components/shared/AppHeader';

interface ReceiptOrder {
  orderId: string;
  packageId: string;
  packageName: string;
  packageSummary: string;
  baseAmount: number | null;
  uniqueCode: number | null;
  amount: number;
  status: string;
  merchantName: string;
  nmid: string | null;
  autoVerified: boolean;
  customerName: string | null;
  customerEmail: string | null;
  senderName: string | null;
  createdAt: string;
  paidAt: string | null;
}

function formatRupiah(amount: number): string {
  return `Rp ${Math.round(amount).toLocaleString('id-ID')}`;
}

function formatDateWib(iso: string | null): string {
  if (!iso) return '-';
  return `${new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(new Date(iso))} WIB`;
}

export default function PaymentReceiptPage() {
  const params = useParams();
  const orderId = params?.orderId as string;

  const [order, setOrder] = useState<ReceiptOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orderId) return;

    let cancelled = false;
    fetch(`/api/payments/${encodeURIComponent(orderId)}/status`, { cache: 'no-store' })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.message || 'Nota pembayaran tidak ditemukan.');
        }
        return data as ReceiptOrder;
      })
      .then((data) => {
        if (!cancelled) {
          setOrder(data);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Gagal memuat bukti pembayaran.');
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [orderId]);

  const handlePrintPdf = () => {
    window.print();
  };

  const handleDownloadHtml = () => {
    if (!order) return;

    const hasUniqueCode =
      typeof order.uniqueCode === 'number' &&
      order.uniqueCode > 0 &&
      typeof order.baseAmount === 'number';

    const statusLabel = order.status === 'PAID' ? 'LUNAS' : order.status;
    const statusColor = order.status === 'PAID' ? '#15803D' : '#B45309';
    const statusBg = order.status === 'PAID' ? '#DCFCE7' : '#FEF3C7';

    const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Nota-${order.orderId}</title>
  <style>
    body { font-family: 'Segoe UI', Arial, sans-serif; background: #F6F9FE; color: #1B2A41; margin: 0; padding: 32px 16px; }
    .card { max-width: 600px; margin: 0 auto; background: #fff; border: 1px solid #D2E2F7; border-radius: 20px; padding: 32px; }
    .head { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #E2E8F0; padding-bottom: 16px; margin-bottom: 24px; }
    .brand { font-size: 24px; font-weight: 800; color: #2F67BB; }
    .dot { color: #F26A2B; }
    .badge { padding: 6px 14px; border-radius: 999px; font-size: 12px; font-weight: 700; color: ${statusColor}; background: ${statusBg}; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; }
    td { padding: 10px 0; font-size: 14px; border-bottom: 1px solid #F1F5F9; }
    td.label { color: #64748B; }
    td.val { text-align: right; font-weight: 600; color: #1B2A41; }
    tr.total td { border-top: 2px dashed #CBD5E1; border-bottom: none; padding-top: 16px; font-size: 16px; font-weight: 800; color: #2F67BB; }
    .foot { margin-top: 24px; font-size: 12px; color: #64748B; text-align: center; }
  </style>
</head>
<body>
  <div class="card">
    <div class="head">
      <div>
        <div class="brand">Wawancarain<span class="dot">.</span></div>
        <div style="font-size:12px;color:#64748B;margin-top:4px;">Bukti & Nota Pembayaran Resmi</div>
      </div>
      <span class="badge">${statusLabel}</span>
    </div>
    <table>
      <tr><td class="label">No. Order</td><td class="val" style="font-family:monospace;">${order.orderId}</td></tr>
      <tr><td class="label">Nama Pembeli</td><td class="val">${order.customerName || '-'}</td></tr>
      <tr><td class="label">Email</td><td class="val">${order.customerEmail || '-'}</td></tr>
      <tr><td class="label">Tanggal Transaksi</td><td class="val">${formatDateWib(order.paidAt || order.createdAt)}</td></tr>
      <tr><td class="label">Metode Pembayaran</td><td class="val">QRIS (${order.merchantName})</td></tr>
      ${order.nmid ? `<tr><td class="label">NMID</td><td class="val" style="font-family:monospace;">${order.nmid}</td></tr>` : ''}
      <tr><td class="label">Paket</td><td class="val">${order.packageName}</td></tr>
      <tr><td class="label">Benefit</td><td class="val">${order.packageSummary}</td></tr>
      ${
        hasUniqueCode
          ? `<tr><td class="label">Harga Paket</td><td class="val">${formatRupiah(order.baseAmount!)}</td></tr>
             <tr><td class="label">Kode Unik</td><td class="val" style="color:#F26A2B;">+${formatRupiah(order.uniqueCode!)}</td></tr>`
          : ''
      }
      <tr class="total"><td>Total Dibayar</td><td class="val" style="font-size:20px;color:#2F67BB;">${formatRupiah(order.amount)}</td></tr>
    </table>
    <div class="foot">Terima kasih telah menggunakan Wawancarain. Simpan nota ini sebagai bukti transaksi yang sah.</div>
  </div>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Nota-${order.orderId}.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F9FE] text-[#1B2A41]">
      <div className="print:hidden">
        <AppHeader />
      </div>

      <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-8 sm:py-12">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6 print:hidden">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 text-sm font-bold text-[#2F67BB] hover:text-[#4A8DF0] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Dashboard
          </Link>

          {order && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadHtml}
                className="px-4 py-2 rounded-xl bg-white border border-slate-300 hover:border-[#2F67BB] text-[#1B2A41] text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4 text-[#2F67BB]" />
                Unduh Nota (HTML)
              </button>
              <button
                type="button"
                onClick={handlePrintPdf}
                className="px-4 py-2 rounded-xl bg-[#F26A2B] hover:bg-[#d95316] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                Unduh / Cetak PDF
              </button>
            </div>
          )}
        </div>

        {loading ? (
          <div className="rounded-3xl bg-white border border-[#D2E2F7] p-10 text-center shadow-sm">
            <Loader2 className="w-8 h-8 text-[#2F67BB] animate-spin mx-auto mb-3" />
            <p className="text-sm font-semibold text-slate-600">Memuat bukti pembayaran...</p>
          </div>
        ) : error || !order ? (
          <div className="rounded-3xl bg-white border border-rose-200 p-8 text-center shadow-sm">
            <AlertCircle className="w-8 h-8 text-rose-500 mx-auto mb-3" />
            <h1 className="text-lg font-bold text-[#1B2A41] mb-1">Nota Tidak Tersedia</h1>
            <p className="text-sm text-slate-600">{error || 'Transaksi tidak ditemukan.'}</p>
          </div>
        ) : (
          <article className="rounded-3xl bg-white border border-[#D2E2F7] p-6 sm:p-10 shadow-sm print:shadow-none print:border-slate-300">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-6 mb-6">
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-[#2F67BB] tracking-tight">
                  Wawancarain<span className="text-[#F26A2B]">.</span>
                </h1>
                <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5" />
                  Bukti &amp; Nota Pembayaran Resmi
                </p>
              </div>

              {order.status === 'PAID' ? (
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-100 text-emerald-700 text-xs font-extrabold tracking-wide uppercase">
                  <CheckCircle2 className="w-4 h-4" />
                  LUNAS
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-amber-100 text-amber-800 text-xs font-extrabold tracking-wide uppercase">
                  <Clock className="w-4 h-4" />
                  {order.status}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6 text-xs">
              <div className="p-4 rounded-2xl bg-[#F6F9FE] border border-[#D2E2F7]/70 space-y-1">
                <p className="font-bold text-slate-500 uppercase tracking-wide text-[10px]">
                  Ditagihkan Kepada
                </p>
                <p className="font-bold text-sm text-[#1B2A41]">{order.customerName || 'Kandidat'}</p>
                <p className="text-slate-600">{order.customerEmail || '-'}</p>
              </div>

              <div className="p-4 rounded-2xl bg-[#F6F9FE] border border-[#D2E2F7]/70 space-y-1">
                <p className="font-bold text-slate-500 uppercase tracking-wide text-[10px]">
                  Detail Transaksi
                </p>
                <p className="font-mono font-bold text-[#1B2A41]">{order.orderId}</p>
                <p className="text-slate-600">{formatDateWib(order.paidAt || order.createdAt)}</p>
              </div>
            </div>

            <div className="border-t border-b border-slate-100 py-4 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-500">Metode Pembayaran</span>
                <span className="font-semibold text-[#1B2A41] text-right">
                  QRIS ({order.merchantName})
                </span>
              </div>
              {order.nmid && (
                <div className="flex items-center justify-between gap-4">
                  <span className="text-slate-500">NMID Merchant</span>
                  <span className="font-mono font-semibold text-[#1B2A41]">{order.nmid}</span>
                </div>
              )}
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-500">Paket</span>
                <span className="font-bold text-[#1B2A41] text-right">{order.packageName}</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-500">Benefit Aktif</span>
                <span className="font-semibold text-[#1B2A41] text-right">{order.packageSummary}</span>
              </div>

              {typeof order.uniqueCode === 'number' &&
                order.uniqueCode > 0 &&
                typeof order.baseAmount === 'number' && (
                  <>
                    <div className="flex items-center justify-between gap-4 pt-2 border-t border-slate-100">
                      <span className="text-slate-500">Harga Paket</span>
                      <span className="font-semibold text-[#1B2A41]">
                        {formatRupiah(order.baseAmount)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-slate-500">Kode Unik</span>
                      <span className="font-semibold text-[#F26A2B]">
                        +{formatRupiah(order.uniqueCode)}
                      </span>
                    </div>
                  </>
                )}
            </div>

            <div className="flex items-center justify-between gap-4 pt-5">
              <span className="text-base font-extrabold text-[#1B2A41]">Total Dibayar</span>
              <span className="text-2xl sm:text-3xl font-black text-[#2F67BB]">
                {formatRupiah(order.amount)}
              </span>
            </div>

            <p className="text-[11px] text-slate-400 text-center mt-8 pt-6 border-t border-dashed border-slate-200">
              Dokumen ini diterbitkan secara otomatis oleh Wawancarain sebagai bukti pembayaran yang sah.
            </p>
          </article>
        )}
      </main>
    </div>
  );
}
