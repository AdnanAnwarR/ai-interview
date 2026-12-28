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

  const handleDownloadPdf = async () => {
    if (!order) return;

    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 20;
    const contentWidth = pageWidth - margin * 2;
    let y = 26;

    // Header background bar
    doc.setFillColor(246, 249, 254);
    doc.roundedRect(margin, 16, contentWidth, 24, 4, 4, 'F');

    // Brand: Wawancarain.
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(22);
    doc.setTextColor(47, 103, 187);
    doc.text('Wawancarain', margin + 6, y + 3);
    const brandWidth = doc.getTextWidth('Wawancarain');
    doc.setTextColor(242, 106, 43);
    doc.text('.', margin + 6 + brandWidth, y + 3);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Bukti & Nota Pembayaran Resmi', margin + 6, y + 10);

    // Status pill
    const statusLabel = order.status === 'PAID' ? 'LUNAS' : order.status;
    const isPaid = order.status === 'PAID';
    const pillWidth = Math.max(26, doc.getTextWidth(statusLabel) + 14);
    const pillX = pageWidth - margin - pillWidth - 6;
    doc.setFillColor(isPaid ? 220 : 254, isPaid ? 252 : 243, isPaid ? 231 : 199);
    doc.roundedRect(pillX, y - 3, pillWidth, 9, 4.5, 4.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(isPaid ? 21 : 180, isPaid ? 128 : 83, isPaid ? 61 : 9);
    doc.text(statusLabel, pillX + pillWidth / 2, y + 2.8, { align: 'center' });

    y = 52;

    // Two info boxes
    const boxGap = 6;
    const boxWidth = (contentWidth - boxGap) / 2;
    doc.setFillColor(246, 249, 254);
    doc.setDrawColor(210, 226, 247);
    doc.roundedRect(margin, y, boxWidth, 24, 3, 3, 'FD');
    doc.roundedRect(margin + boxWidth + boxGap, y, boxWidth, 24, 3, 3, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text('DITAGIHKAN KEPADA', margin + 5, y + 6.5);
    doc.text('DETAIL TRANSAKSI', margin + boxWidth + boxGap + 5, y + 6.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(27, 42, 65);
    doc.text(order.customerName || 'Kandidat', margin + 5, y + 13);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(order.customerEmail || '-', margin + 5, y + 19);

    doc.setFont('courier', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(27, 42, 65);
    doc.text(order.orderId, margin + boxWidth + boxGap + 5, y + 13);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(formatDateWib(order.paidAt || order.createdAt), margin + boxWidth + boxGap + 5, y + 19);

    y += 38;

    // Line items helper
    const drawRow = (
      label: string,
      value: string,
      options?: { boldValue?: boolean; valueColor?: [number, number, number]; mono?: boolean }
    ) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(100, 116, 139);
      doc.text(label, margin + 2, y);

      doc.setFont(options?.mono ? 'courier' : 'helvetica', options?.boldValue ? 'bold' : 'normal');
      doc.setFontSize(10);
      const [r, g, b] = options?.valueColor || [27, 42, 65];
      doc.setTextColor(r, g, b);
      doc.text(value, pageWidth - margin - 2, y, { align: 'right' });

      y += 4;
      doc.setDrawColor(241, 245, 249);
      doc.line(margin, y, pageWidth - margin, y);
      y += 8;
    };

    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y - 6, pageWidth - margin, y - 6);

    drawRow('Metode Pembayaran', `QRIS (${order.merchantName})`);
    if (order.nmid) {
      drawRow('NMID Merchant', order.nmid, { mono: true });
    }
    drawRow('Paket', order.packageName, { boldValue: true });
    drawRow('Benefit Aktif', order.packageSummary);

    const hasUniqueCode =
      typeof order.uniqueCode === 'number' &&
      order.uniqueCode > 0 &&
      typeof order.baseAmount === 'number';

    if (hasUniqueCode) {
      drawRow('Harga Paket', formatRupiah(order.baseAmount!));
      drawRow('Kode Unik', `+${formatRupiah(order.uniqueCode!)}`, {
        boldValue: true,
        valueColor: [242, 106, 43],
      });
    }

    // Total box
    y += 2;
    doc.setFillColor(234, 242, 254);
    doc.roundedRect(margin, y - 6, contentWidth, 16, 3, 3, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(27, 42, 65);
    doc.text('Total Dibayar', margin + 6, y + 4);
    doc.setFontSize(16);
    doc.setTextColor(47, 103, 187);
    doc.text(formatRupiah(order.amount), pageWidth - margin - 6, y + 4.5, { align: 'right' });

    y += 24;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(148, 163, 184);
    doc.text(
      'Dokumen ini diterbitkan secara otomatis oleh Wawancarain sebagai bukti pembayaran yang sah.',
      pageWidth / 2,
      y,
      { align: 'center' }
    );

    doc.save(`Nota-${order.orderId}.pdf`);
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
                onClick={handleDownloadPdf}
                className="px-4 py-2 rounded-xl bg-white border border-slate-300 hover:border-[#2F67BB] text-[#1B2A41] text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4 text-[#2F67BB]" />
                Unduh Nota (PDF)
              </button>
              <button
                type="button"
                onClick={handlePrintPdf}
                className="px-4 py-2 rounded-xl bg-[#F26A2B] hover:bg-[#d95316] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                Cetak PDF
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
