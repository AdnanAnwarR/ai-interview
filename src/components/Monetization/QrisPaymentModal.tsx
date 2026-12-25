'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Image from 'next/image';
import {
  X,
  QrCode,
  CheckCircle2,
  Loader2,
  Download,
  Copy,
  Check,
  Clock,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';

export interface QrisOrderData {
  orderId: string;
  baseAmount?: number;
  uniqueCode?: number;
  amount: number;
  formattedAmount: string;
  expiresAt?: string;
  qrImageUrl: string;
  qrisString: string;
  merchantName: string;
  merchantCity: string;
  nmid: string;
  package: {
    id: string;
    name: string;
    type: 'credits' | 'subscription';
  };
}

interface QrisPaymentModalProps {
  order: QrisOrderData | null;
  onClose: () => void;
  onPaid: (order: QrisOrderData) => void;
}

const QrisPaymentModalContent: React.FC<{
  order: QrisOrderData;
  onClose: () => void;
  onPaid: (order: QrisOrderData) => void;
}> = ({ order, onClose, onPaid }) => {
  const [senderName, setSenderName] = useState('');
  const [isConfirming, setIsConfirming] = useState(false);
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);
  const [reportedPaid, setReportedPaid] = useState(false);
  const [copiedOrderId, setCopiedOrderId] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [rejectedMessage, setRejectedMessage] = useState<string | null>(null);

  const checkOrderStatus = useCallback(
    async (silent = false) => {
      if (!silent) setIsCheckingStatus(true);
      setStatusError(null);

      try {
        const res = await fetch(`/api/payments/${order.orderId}/status`, {
          cache: 'no-store',
        });
        const data = await res.json();

        if (!res.ok) {
          if (!silent) {
            setStatusError(data.message || 'Gagal memeriksa status pembayaran.');
          }
          return;
        }

        if (data.status === 'PAID') {
          window.dispatchEvent(new Event('balance-updated'));
          onPaid(order);
        } else if (data.status === 'FAILED' || data.status === 'EXPIRED') {
          setRejectedMessage(
            'Transaksi ini ditolak atau kedaluwarsa. Silakan buat transaksi baru.'
          );
        }
      } catch {
        if (!silent) {
          setStatusError('Gangguan jaringan saat memeriksa status pembayaran.');
        }
      } finally {
        if (!silent) setIsCheckingStatus(false);
      }
    },
    [order, onPaid]
  );

  // Auto-poll status setiap 4 detik selama modal QRIS terbuka (untuk verifikasi otomatis via webhook)
  useEffect(() => {
    if (rejectedMessage) return;

    const intervalId = setInterval(() => {
      checkOrderStatus(true);
    }, 4000);

    return () => clearInterval(intervalId);
  }, [rejectedMessage, checkOrderStatus]);

  const handleConfirmPaid = async () => {
    setIsConfirming(true);
    setStatusError(null);

    try {
      const res = await fetch(`/api/payments/${order.orderId}/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          senderName: senderName.trim() || undefined,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || 'Gagal mengirim konfirmasi pembayaran.');
      }

      if (data.status === 'PAID') {
        window.dispatchEvent(new Event('balance-updated'));
        onPaid(order);
        return;
      }

      setReportedPaid(true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal mengirim konfirmasi.';
      setStatusError(msg);
    } finally {
      setIsConfirming(false);
    }
  };

  const handleDownloadQr = () => {
    const link = document.createElement('a');
    link.href = order.qrImageUrl;
    link.download = `QRIS-${order.orderId}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCopyOrderId = async () => {
    try {
      await navigator.clipboard.writeText(order.orderId);
      setCopiedOrderId(true);
      setTimeout(() => setCopiedOrderId(false), 2000);
    } catch {
      // Abaikan jika browser membatasi clipboard
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/65 backdrop-blur-xs animate-in fade-in duration-150 overflow-y-auto">
      <div className="w-full max-w-md bg-white border border-[#2F67BB]/20 rounded-3xl shadow-2xl overflow-hidden relative my-auto">
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup pop-up QRIS"
          className="absolute top-4 right-4 p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-white/80 transition-colors z-10 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="bg-[#EAF2FE] px-6 py-5 border-b border-[#4A8DF0]/20">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white text-[#2F67BB] text-[11px] font-bold shadow-xs mb-2">
            <QrCode className="w-3.5 h-3.5 text-[#F26A2B]" />
            <span>QRIS Standar Nasional</span>
          </div>
          <h3 className="text-lg font-extrabold text-[#1B2A41]">
            Scan QRIS untuk Membayar
          </h3>
          <p className="text-xs text-slate-600 mt-0.5">
            Merchant: <strong>{order.merchantName}</strong> • NMID: {order.nmid}
          </p>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4">
          {/* Ringkasan Paket & Nominal */}
          <div className="p-3.5 rounded-2xl bg-[#F6F9FE] border border-[#2F67BB]/15 space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                  {order.package.name}
                </p>
                <p className="text-2xl font-black text-[#1B2A41] mt-0.5">
                  {order.formattedAmount}
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-xl bg-emerald-100 text-emerald-700 text-[11px] font-bold text-right leading-tight">
                Nominal otomatis
                <br />
                terisi saat scan
              </span>
            </div>
            {typeof order.uniqueCode === 'number' && order.uniqueCode > 0 && typeof order.baseAmount === 'number' && (
              <div className="pt-2 border-t border-[#2F67BB]/10 flex items-center justify-between text-[11px] text-slate-600">
                <span>
                  Harga Rp {order.baseAmount.toLocaleString('id-ID')} + Kode Unik{' '}
                  <strong className="text-[#F26A2B]">+{order.uniqueCode}</strong>
                </span>
                <span className="font-semibold text-emerald-700">Auto-cek aktif</span>
              </div>
            )}
          </div>

          {/* Gambar QR Code */}
          <div className="flex flex-col items-center">
            <div className="p-3 rounded-2xl bg-white border-2 border-slate-200 shadow-xs">
              <Image
                src={order.qrImageUrl}
                alt={`QRIS ${order.orderId}`}
                width={240}
                height={240}
                unoptimized
                className="w-56 h-56 sm:w-60 sm:h-60 object-contain"
              />
            </div>
            <p className="text-[11px] text-slate-500 mt-2.5 text-center">
              Scan menggunakan ShopeePay, GoPay, OVO, DANA, LinkAja, atau m-Banking
            </p>

            <div className="flex items-center gap-2 mt-2.5">
              <button
                type="button"
                onClick={handleDownloadQr}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Unduh QR
              </button>
              <button
                type="button"
                onClick={handleCopyOrderId}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
              >
                {copiedOrderId ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="text-emerald-700">Order ID Disalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span className="font-mono">{order.orderId}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {statusError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{statusError}</span>
            </div>
          )}

          {rejectedMessage ? (
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs space-y-2">
              <p className="font-bold">Pembayaran Belum Terverifikasi</p>
              <p>{rejectedMessage}</p>
            </div>
          ) : reportedPaid ? (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-3">
              <div className="flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="text-xs text-amber-900">
                  <p className="font-bold">Menunggu Verifikasi Admin</p>
                  <p className="mt-0.5 text-amber-800">
                    Konfirmasi Anda sudah dikirim. Saldo sesi/PRO akan aktif begitu Admin menyetujui pembayaran Anda.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => checkOrderStatus(false)}
                disabled={isCheckingStatus}
                className="w-full py-2.5 rounded-xl bg-white border border-amber-300 hover:bg-amber-100/60 text-amber-900 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
              >
                {isCheckingStatus ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Memeriksa status...</span>
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Cek Status Sekarang</span>
                  </>
                )}
              </button>
            </div>
          ) : (
            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-center gap-2 text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2F67BB] shrink-0" />
                <span>Menunggu pembayaran otomatis — paket aktif begitu dana terdeteksi.</span>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Nama Pengirim / Akun E-Wallet (opsional, untuk bantuan verifikasi manual)
                </label>
                <input
                  type="text"
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder="Contoh: Budi Santoso / ShopeePay"
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:border-[#2F67BB] outline-hidden"
                />
              </div>

              <button
                type="button"
                onClick={handleConfirmPaid}
                disabled={isConfirming}
                className="w-full py-3.5 rounded-2xl bg-[#F26A2B] hover:bg-[#d95316] text-white font-bold text-sm shadow-md shadow-[#F26A2B]/20 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60"
              >
                {isConfirming ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Mengirim konfirmasi...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Saya Sudah Bayar</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const QrisPaymentModal: React.FC<QrisPaymentModalProps> = ({
  order,
  onClose,
  onPaid,
}) => {
  if (!order) return null;
  return (
    <QrisPaymentModalContent
      key={order.orderId}
      order={order}
      onClose={onClose}
      onPaid={onPaid}
    />
  );
};
