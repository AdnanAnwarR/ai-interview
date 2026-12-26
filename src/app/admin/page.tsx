'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { AppHeader } from '@/components/shared/AppHeader';
import {
  ShieldAlert,
  Users,
  Sparkles,
  CreditCard,
  Activity,
  Cpu,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Plus,
  Crown,
  Ban,
  Search,
  Loader2,
  MessageSquare,
} from 'lucide-react';

interface AdminUser {
  id: string;
  name: string | null;
  email: string | null;
  role: 'USER' | 'ADMIN';
  credits: number;
  subscriptionUntil: string | null;
  createdAt: string;
  _count: { interviewSessions: number };
}

interface AdminOrder {
  id: string;
  packageId: string;
  amount: number;
  status: string;
  createdAt: string;
  paidAt: string | null;
  midtransPayload?: {
    customerReportedPaid?: boolean;
    senderName?: string;
    customerReportedAt?: string;
    autoVerified?: boolean;
    verifiedVia?: string;
    uniqueCode?: number;
  } | null;
  user: { name: string | null; email: string | null };
}

interface AdminSession {
  id: string;
  company: string;
  position: string;
  level: string;
  style: string;
  status: string;
  createdAt: string;
  user: { name: string | null; email: string | null };
  evaluation: { overallScore: number } | null;
}

interface AiLog {
  id: string;
  model: string;
  endpoint: string;
  promptTokens: number;
  outputTokens: number;
  totalTokens: number;
  status: string;
  errorMessage: string | null;
  createdAt: string;
}

interface AdminOverviewData {
  stats: {
    totalUsers: number;
    proUsers: number;
    totalSessions: number;
    finishedSessions: number;
    totalRevenue: number;
    paidOrdersCount: number;
    totalAiRequests: number;
    totalAiTokens: number;
    promptTokens: number;
    outputTokens: number;
  };
  systemHealth: {
    database: boolean;
    geminiConfigured: boolean;
    qrisConfigured: boolean;
    googleOAuthConfigured: boolean;
  };
  users: AdminUser[];
  orders: AdminOrder[];
  sessions: AdminSession[];
  aiLogs: AiLog[];
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'users' | 'orders' | 'sessions'>('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const fetchOverview = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/overview');
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } catch (err) {
      console.error('Failed to fetch admin overview:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const handleUserAction = async (
    userId: string,
    action: 'add-credits' | 'grant-pro' | 'revoke-pro' | 'set-role',
    extra?: { creditsDelta?: number; proDays?: number; role?: 'USER' | 'ADMIN' }
  ) => {
    setActionLoading(`${userId}-${action}`);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, action, ...extra }),
      });
      if (res.ok) {
        showToast('Perubahan pengguna berhasil disimpan.');
        await fetchOverview();
      } else {
        showToast('Gagal memperbarui data pengguna.');
      }
    } catch {
      showToast('Terjadi gangguan jaringan.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleOrderDecision = async (orderId: string, action: 'approve' | 'reject') => {
    setActionLoading(`order-${orderId}`);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const json = await res.json();
      showToast(json.message || `Order ${orderId} diperbarui.`);
      await fetchOverview();
    } catch {
      showToast('Gagal memperbarui status order.');
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5F9FF] flex flex-col">
        <AppHeader />
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
            <div className="space-y-2.5">
              <div className="w-40 h-6 rounded-full bg-slate-200 animate-pulse" />
              <div className="w-72 h-9 rounded-xl bg-slate-200 animate-pulse" />
              <div className="w-96 max-w-full h-4 rounded-lg bg-slate-200/80 animate-pulse" />
            </div>
            <div className="w-32 h-10 rounded-xl bg-slate-200 animate-pulse" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="bg-white rounded-2xl border border-[#D2E2F7] p-5 space-y-3">
                <div className="w-28 h-4 rounded bg-slate-200 animate-pulse" />
                <div className="w-24 h-8 rounded-lg bg-slate-200 animate-pulse" />
                <div className="w-36 h-3 rounded bg-slate-100 animate-pulse" />
              </div>
            ))}
          </div>
          <div className="flex gap-2 mb-6">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="w-36 h-10 rounded-xl bg-slate-200 animate-pulse" />
            ))}
          </div>
          <div className="bg-white rounded-3xl border border-[#D2E2F7] p-6 space-y-4">
            <div className="w-56 h-6 rounded-lg bg-slate-200 animate-pulse" />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-12 rounded-2xl bg-slate-100 animate-pulse" />
              ))}
            </div>
            <div className="space-y-2.5 pt-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-10 rounded-xl bg-slate-100 animate-pulse" />
              ))}
            </div>
          </div>
        </main>
      </div>
    );
  }

  const filteredUsers = (data?.users || []).filter((u) => {
    const q = searchQuery.toLowerCase();
    return (
      (u.name || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q)
    );
  });

  // Estimasi kasar biaya token Gemini Flash ($0.075 / 1M input, $0.30 / 1M output -> ~Rp 16.000/USD)
  const estUsd =
    ((data?.stats.promptTokens || 0) / 1_000_000) * 0.075 +
    ((data?.stats.outputTokens || 0) / 1_000_000) * 0.3;
  const estIdr = Math.round(estUsd * 16000);

  return (
    <div className="min-h-screen bg-[#F5F9FF] flex flex-col text-[#1B2A41] font-sans antialiased">
      <AppHeader />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-8">
        {/* Header Admin */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1B2A41] text-[#FFC857] text-xs font-bold mb-2">
              <ShieldAlert className="w-3.5 h-3.5" />
              Superuser Control Panel
            </div>
            <h1 className="font-fraunces text-2xl sm:text-3xl font-bold text-[#1B2A41]">
              Dashboard Admin Wawancarain
            </h1>
            <p className="text-sm text-[#4F637E] mt-1">
              Kelola pengguna, kuota kredit, langganan PRO, transaksi Midtrans, dan pantau penggunaan AI.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setLoading(true);
              fetchOverview();
            }}
            className="px-4 py-2.5 rounded-xl bg-white border border-[#D2E2F7] hover:border-[#2F67BB] text-xs font-bold text-[#2F67BB] flex items-center gap-2 shadow-xs cursor-pointer self-start"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Refresh Data</span>
          </button>
        </div>

        {toast && (
          <div className="mb-6 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{toast}</span>
          </div>
        )}

        {/* Top KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <div className="bg-white rounded-2xl border border-[#D2E2F7] p-5 shadow-xs">
            <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase mb-2">
              <span>Total Pengguna</span>
              <Users className="w-4 h-4 text-[#2F67BB]" />
            </div>
            <div className="text-3xl font-black text-[#1B2A41]">{data?.stats.totalUsers ?? 0}</div>
            <p className="text-xs text-emerald-600 font-semibold mt-1">
              {data?.stats.proUsers ?? 0} akun PRO Aktif
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-[#D2E2F7] p-5 shadow-xs">
            <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase mb-2">
              <span>Total Pendapatan</span>
              <CreditCard className="w-4 h-4 text-[#F26A2B]" />
            </div>
            <div className="text-3xl font-black text-[#1B2A41]">
              Rp {(data?.stats.totalRevenue ?? 0).toLocaleString('id-ID')}
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Dari {data?.stats.paidOrdersCount ?? 0} transaksi PAID
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-[#D2E2F7] p-5 shadow-xs">
            <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase mb-2">
              <span>Sesi Wawancara</span>
              <MessageSquare className="w-4 h-4 text-[#4A8DF0]" />
            </div>
            <div className="text-3xl font-black text-[#1B2A41]">{data?.stats.totalSessions ?? 0}</div>
            <p className="text-xs text-slate-500 mt-1">
              {data?.stats.finishedSessions ?? 0} sesi selesai dievaluasi
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-[#D2E2F7] p-5 shadow-xs">
            <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase mb-2">
              <span>Penggunaan AI (Token)</span>
              <Cpu className="w-4 h-4 text-amber-500" />
            </div>
            <div className="text-3xl font-black text-[#1B2A41]">
              {(data?.stats.totalAiTokens ?? 0).toLocaleString('id-ID')}
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {data?.stats.totalAiRequests ?? 0} request • Est. ~Rp {estIdr.toLocaleString('id-ID')}
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 mb-6 border-b border-[#D2E2F7] pb-3">
          {[
            { id: 'overview', label: 'AI Monitor & Kesehatan Sistem', icon: Activity },
            { id: 'users', label: `Pengguna (${data?.users.length ?? 0})`, icon: Users },
            { id: 'orders', label: `Transaksi Midtrans (${data?.orders.length ?? 0})`, icon: CreditCard },
            { id: 'sessions', label: `Sesi Wawancara (${data?.sessions.length ?? 0})`, icon: Sparkles },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer ${
                  active
                    ? 'bg-[#2F67BB] text-white shadow-sm'
                    : 'bg-white text-[#4F637E] hover:bg-[#EAF2FE] hover:text-[#2F67BB] border border-[#D2E2F7]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: OVERVIEW & AI HEALTH */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="bg-white rounded-3xl border border-[#D2E2F7] p-6 shadow-xs">
              <h2 className="font-bold text-base text-[#1B2A41] mb-4 flex items-center gap-2">
                <Activity className="w-5 h-5 text-[#2F67BB]" />
                Status Koneksi Layanan Eksternal
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  { label: 'Neon PostgreSQL', ok: data?.systemHealth.database },
                  { label: 'Google Gemini API', ok: data?.systemHealth.geminiConfigured },
                  { label: 'QRIS Adnan Store', ok: data?.systemHealth.qrisConfigured },
                  { label: 'Google OAuth Login', ok: data?.systemHealth.googleOAuthConfigured },
                ].map((srv) => (
                  <div
                    key={srv.label}
                    className={`p-3.5 rounded-2xl border flex items-center justify-between ${
                      srv.ok ? 'bg-emerald-50/70 border-emerald-200' : 'bg-rose-50 border-rose-200'
                    }`}
                  >
                    <span className="text-xs font-bold text-[#1B2A41]">{srv.label}</span>
                    {srv.ok ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                        <CheckCircle2 className="w-4 h-4" /> Aktif
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-700">
                        <XCircle className="w-4 h-4" /> Kosong
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-[#D2E2F7] p-6 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="font-bold text-base text-[#1B2A41]">Log Penggunaan & Kesehatan AI Terbaru</h2>
                  <p className="text-xs text-slate-500">
                    Mencatat token Gemini yang terpakai pada sesi chat & evaluasi serta deteksi error API (misal 503).
                  </p>
                </div>
              </div>

              {data?.aiLogs && data.aiLogs.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 uppercase">
                        <th className="py-2.5 pr-4">Waktu</th>
                        <th className="py-2.5 pr-4">Model</th>
                        <th className="py-2.5 pr-4">Endpoint</th>
                        <th className="py-2.5 pr-4">Tokens (In / Out)</th>
                        <th className="py-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.aiLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-slate-50">
                          <td className="py-2.5 pr-4 text-slate-500">
                            {new Date(log.createdAt).toLocaleString('id-ID')}
                          </td>
                          <td className="py-2.5 pr-4 font-semibold">{log.model}</td>
                          <td className="py-2.5 pr-4 uppercase">{log.endpoint}</td>
                          <td className="py-2.5 pr-4">
                            {log.promptTokens} / {log.outputTokens} (Total: <strong>{log.totalTokens}</strong>)
                          </td>
                          <td className="py-2.5">
                            <span
                              className={`px-2 py-0.5 rounded-full font-bold text-[11px] ${
                                log.status === 'SUCCESS'
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : 'bg-rose-100 text-rose-700'
                              }`}
                            >
                              {log.status}
                            </span>
                            {log.errorMessage && (
                              <span className="block text-[10px] text-rose-600 mt-0.5 truncate max-w-xs">
                                {log.errorMessage}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-sm text-slate-500 py-6 text-center">
                  Belum ada catatan penggunaan AI. Log akan otomatis tercatat saat ada sesi evaluasi baru.
                </p>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: USER MANAGEMENT */}
        {activeTab === 'users' && (
          <div className="bg-white rounded-3xl border border-[#D2E2F7] p-6 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
              <h2 className="font-bold text-base text-[#1B2A41]">Daftar Pengguna</h2>
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama atau email..."
                  className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-slate-200 focus:border-[#2F67BB] outline-hidden"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase">
                    <th className="py-2.5 pr-4">Pengguna</th>
                    <th className="py-2.5 pr-4">Role</th>
                    <th className="py-2.5 pr-4">Kredit</th>
                    <th className="py-2.5 pr-4">Status PRO</th>
                    <th className="py-2.5 pr-4">Sesi</th>
                    <th className="py-2.5">Aksi Cepat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.map((u) => {
                    const isPro =
                      u.subscriptionUntil && new Date(u.subscriptionUntil) > new Date();
                    return (
                      <tr key={u.id} className="hover:bg-slate-50">
                        <td className="py-3 pr-4">
                          <div className="font-bold text-[#1B2A41]">{u.name || '-'}</div>
                          <div className="text-slate-500">{u.email}</div>
                        </td>
                        <td className="py-3 pr-4">
                          <span
                            className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                              u.role === 'ADMIN'
                                ? 'bg-[#1B2A41] text-[#FFC857]'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {u.role}
                          </span>
                        </td>
                        <td className="py-3 pr-4 font-bold text-[#2F67BB]">{u.credits} Sesi</td>
                        <td className="py-3 pr-4">
                          {isPro ? (
                            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold text-[11px]">
                              PRO s/d {new Date(u.subscriptionUntil!).toLocaleDateString('id-ID')}
                            </span>
                          ) : (
                            <span className="text-slate-400">Gratis</span>
                          )}
                        </td>
                        <td className="py-3 pr-4">{u._count.interviewSessions}x</td>
                        <td className="py-3">
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              disabled={actionLoading !== null}
                              onClick={() => handleUserAction(u.id, 'add-credits', { creditsDelta: 5 })}
                              className="px-2 py-1 rounded-lg bg-[#EAF2FE] hover:bg-[#2F67BB] hover:text-white text-[#2F67BB] font-bold transition-colors cursor-pointer flex items-center gap-1"
                            >
                              <Plus className="w-3 h-3" /> 5 Kredit
                            </button>
                            {!isPro ? (
                              <button
                                type="button"
                                disabled={actionLoading !== null}
                                onClick={() => handleUserAction(u.id, 'grant-pro', { proDays: 30 })}
                                className="px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-500 hover:text-white text-amber-700 font-bold transition-colors cursor-pointer flex items-center gap-1"
                              >
                                <Crown className="w-3 h-3" /> PRO 30H
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={actionLoading !== null}
                                onClick={() => handleUserAction(u.id, 'revoke-pro')}
                                className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-700 font-bold transition-colors cursor-pointer flex items-center gap-1"
                              >
                                <Ban className="w-3 h-3" /> Cabut PRO
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: ORDERS */}
        {activeTab === 'orders' && (
          <div className="bg-white rounded-3xl border border-[#D2E2F7] p-6 shadow-xs">
            <h2 className="font-bold text-base text-[#1B2A41] mb-4">Riwayat Transaksi QRIS</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase">
                    <th className="py-2.5 pr-4">Order ID</th>
                    <th className="py-2.5 pr-4">Pembeli</th>
                    <th className="py-2.5 pr-4">Paket</th>
                    <th className="py-2.5 pr-4">Nominal</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(data?.orders || []).map((o) => (
                    <tr key={o.id} className="hover:bg-slate-50">
                      <td className="py-3 pr-4 font-mono text-[11px]">{o.id}</td>
                      <td className="py-3 pr-4">
                        <div className="font-bold">{o.user?.name || '-'}</div>
                        <div className="text-slate-500">{o.user?.email}</div>
                        {o.midtransPayload?.senderName && (
                          <div className="text-[11px] text-[#2F67BB] font-semibold mt-0.5">
                            Pengirim: {o.midtransPayload.senderName}
                          </div>
                        )}
                      </td>
                      <td className="py-3 pr-4 font-semibold">{o.packageId}</td>
                      <td className="py-3 pr-4 font-bold">
                        Rp {o.amount.toLocaleString('id-ID')}
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`px-2 py-0.5 rounded-full font-bold text-[11px] ${
                            o.status === 'PAID'
                              ? 'bg-emerald-100 text-emerald-700'
                              : o.status === 'PENDING'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {o.status}
                        </span>
                        {o.status === 'PAID' && o.midtransPayload?.autoVerified && (
                          <span className="block text-[10px] font-bold text-emerald-700 mt-1">
                            {o.midtransPayload.verifiedVia === 'ICYRIEL_PG' ||
                            o.midtransPayload.verifiedVia === 'ICYRIEL_WEBHOOK'
                              ? 'Auto via Icyriel PG'
                              : 'Auto via Webhook'}
                          </span>
                        )}
                        {o.status === 'PENDING' && o.midtransPayload?.customerReportedPaid && (
                          <span className="block text-[10px] font-bold text-[#F26A2B] mt-1">
                            User Konfirmasi Bayar
                          </span>
                        )}
                      </td>
                      <td className="py-3">
                        {o.status === 'PAID' && (
                          <a
                            href={`/payments/${encodeURIComponent(o.id)}/receipt`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-block px-2.5 py-1 rounded-lg bg-[#EAF2FE] hover:bg-[#2F67BB] hover:text-white text-[#2F67BB] font-bold"
                          >
                            Unduh Nota
                          </a>
                        )}
                        {o.status === 'PENDING' && (
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOrderDecision(o.id, 'approve')}
                              disabled={actionLoading === `order-${o.id}`}
                              className="px-2.5 py-1 rounded-lg bg-emerald-100 hover:bg-emerald-600 hover:text-white text-emerald-800 font-bold cursor-pointer disabled:opacity-50"
                            >
                              Setujui (Aktifkan)
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOrderDecision(o.id, 'reject')}
                              disabled={actionLoading === `order-${o.id}`}
                              className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-700 font-bold cursor-pointer disabled:opacity-50"
                            >
                              Tolak
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 4: INTERVIEW SESSIONS */}
        {activeTab === 'sessions' && (
          <div className="bg-white rounded-3xl border border-[#D2E2F7] p-6 shadow-xs">
            <h2 className="font-bold text-base text-[#1B2A41] mb-4">Riwayat Sesi Wawancara</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase">
                    <th className="py-2.5 pr-4">Kandidat</th>
                    <th className="py-2.5 pr-4">Perusahaan & Posisi</th>
                    <th className="py-2.5 pr-4">Gaya</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5">Skor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(data?.sessions || []).map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50">
                      <td className="py-3 pr-4">
                        <div className="font-bold">{s.user?.name || '-'}</div>
                        <div className="text-slate-500">{s.user?.email}</div>
                      </td>
                      <td className="py-3 pr-4">
                        <div className="font-bold">{s.company}</div>
                        <div className="text-slate-500">
                          {s.position} ({s.level})
                        </div>
                      </td>
                      <td className="py-3 pr-4 capitalize">{s.style}</td>
                      <td className="py-3 pr-4">{s.status}</td>
                      <td className="py-3 font-bold text-[#2F67BB]">
                        {s.evaluation ? `${s.evaluation.overallScore}/100` : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
