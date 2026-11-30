'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Compass, Home, LayoutDashboard, SearchX } from 'lucide-react';

export default function NotFound() {
  const router = useRouter();

  return (
    <div className="min-h-screen bg-[#FAFCFF] flex flex-col font-sans antialiased text-[#1B2A41]">
      {/* Header */}
      <header className="w-full border-b border-[#D2E2F7] bg-white/95 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-5 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="font-fraunces text-2xl font-bold tracking-tight text-[#1B2A41]">
              Wawancarain<span className="text-[#F26A2B]">.</span>
            </span>
          </Link>
          <Link
            href="/dashboard"
            className="text-sm font-semibold text-[#2F67BB] hover:underline flex items-center gap-1.5"
          >
            <LayoutDashboard className="w-4 h-4" />
            <span>Dashboard</span>
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-lg bg-white border border-[#DCE6F5] rounded-3xl shadow-sm p-8 sm:p-10 text-center">
          {/* Icon & Badge */}
          <div className="mx-auto mb-5 w-16 h-16 rounded-2xl bg-[#EAF2FE] border border-[#D2E2F7] flex items-center justify-center text-[#2F67BB]">
            <SearchX className="w-8 h-8" />
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF3ED] border border-[#FFD6C2] text-[#D9561A] text-xs font-bold tracking-wide uppercase mb-4">
            <Compass className="w-3.5 h-3.5" />
            <span>Error 404 • Halaman Tidak Ditemukan</span>
          </div>

          <h1 className="font-fraunces text-3xl sm:text-4xl font-bold text-[#1B2A41] mb-3">
            Oops! Rute Tidak Tersedia
          </h1>

          <p className="text-sm sm:text-base text-[#5F6B7D] leading-relaxed mb-8">
            Halaman yang Anda tuju tidak ditemukan, sudah dipindahkan, atau alamat URL yang dimasukkan kurang tepat.
          </p>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#F26A2B] hover:bg-[#D9561A] text-white font-semibold text-sm transition-colors shadow-sm"
            >
              <Home className="w-4 h-4" />
              <span>Kembali ke Beranda</span>
            </Link>

            <button
              type="button"
              onClick={() => router.back()}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#EAF2FE] hover:bg-[#DCE6F5] text-[#2F67BB] font-semibold text-sm transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Halaman Sebelumnya</span>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
