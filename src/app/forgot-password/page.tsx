'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Mail, ArrowLeft, CheckCircle2, AlertCircle, Loader2, KeyRound } from 'lucide-react';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setErrorMessage('Mohon masukkan alamat email akun Anda.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data.error || 'Gagal memproses permintaan.');
      } else {
        setSuccessMessage(data.message);
      }
    } catch {
      setErrorMessage('Terjadi gangguan jaringan. Silakan coba lagi.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFCFF] flex flex-col font-sans antialiased text-[#1B2A41]">
      {/* Simple Header */}
      <header className="w-full border-b border-[#D2E2F7] bg-white/95 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-5 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="font-fraunces text-2xl font-bold tracking-tight text-[#1B2A41]">
              Wawancarain<span className="text-[#F26A2B]">.</span>
            </span>
          </Link>
          <Link href="/login" className="text-sm font-semibold text-[#2F67BB] hover:underline flex items-center gap-1">
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Login</span>
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-12 flex items-center justify-center">
        <div className="w-full max-w-md bg-white rounded-3xl border border-[#D2E2F7] p-6 sm:p-8 shadow-card">
          <div className="text-center mb-6">
            <div className="w-12 h-12 rounded-2xl bg-[#EAF2FE] text-[#2F67BB] mx-auto flex items-center justify-center mb-3">
              <KeyRound className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-bold font-fraunces text-[#1B2A41]">
              Lupa Kata Sandi?
            </h1>
            <p className="text-sm text-[#4F637E] mt-1.5">
              Masukkan alamat email yang terdaftar. Kami akan mengirimkan pesan berisi tautan untuk memperbarui kata sandi Anda.
            </p>
          </div>

          {errorMessage && (
            <div className="mb-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{errorMessage}</span>
            </div>
          )}

          {successMessage ? (
            <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-3 text-center">
              <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-bold text-emerald-900 text-base mb-1">
                  Email Pemulihan Terkirim!
                </h3>
                <p className="text-xs sm:text-sm text-emerald-800 leading-relaxed">
                  {successMessage}
                </p>
              </div>
              <Link
                href="/login"
                className="inline-block text-xs font-bold text-[#2F67BB] hover:underline pt-1"
              >
                ← Kembali ke Halaman Login
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#1B2A41] uppercase tracking-wider mb-1.5">
                  Alamat Email Terdaftar
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="email"
                    name="forgot_email"
                    autoComplete="off"
                    suppressHydrationWarning
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@email.com"
                    required
                    className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-[#D2E2F7] focus:outline-hidden focus:border-[#4A8DF0] bg-[#FAFCFF]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                suppressHydrationWarning
                className="w-full py-3.5 rounded-full bg-[#2F67BB] hover:bg-[#245296] text-white font-bold text-sm sm:text-base shadow-md transition-all active:scale-98 disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
              >
                {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                <span>Kirim Pesan Reset Kata Sandi</span>
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
