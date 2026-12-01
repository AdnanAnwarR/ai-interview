'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Sparkles,
  Compass,
  CreditCard,
  User,
  LayoutDashboard,
  Menu,
  X,
  ShieldCheck,
} from 'lucide-react';

export function AppHeader() {
  const pathname = usePathname();
  const [sessionsRemaining, setSessionsRemaining] = useState<number | null>(null);
  const [userPlan, setUserPlan] = useState<'free' | 'pro' | 'unlimited'>('free');
  const [proDaysRemaining, setProDaysRemaining] = useState<number>(0);
  const [userImage, setUserImage] = useState<string | null>(null);
  const [userName, setUserName] = useState<string>('');
  const [userRole, setUserRole] = useState<'USER' | 'ADMIN'>('USER');
  const [isLoaded, setIsLoaded] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const fetchBalance = useCallback(() => {
    fetch('/api/user/balance')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) {
          if (typeof data.sessionsRemaining === 'number') setSessionsRemaining(data.sessionsRemaining);
          if (data.plan) setUserPlan(data.plan);
          if (typeof data.proDaysRemaining === 'number') setProDaysRemaining(data.proDaysRemaining);
          if (data.image) setUserImage(data.image);
          if (data.name) setUserName(data.name);
          if (data.role === 'ADMIN') setUserRole('ADMIN');
        }
        setIsLoaded(true);
      })
      .catch(() => setIsLoaded(true));
  }, []);

  useEffect(() => {
    fetchBalance();
    const handleUpdate = () => fetchBalance();
    window.addEventListener('balance-updated', handleUpdate);
    return () => window.removeEventListener('balance-updated', handleUpdate);
  }, [pathname, fetchBalance]);

  // Tutup menu saat navigasi
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  const navLinks = [
    ...(userRole === 'ADMIN'
      ? [{ href: '/admin', label: 'Admin', icon: <ShieldCheck className="w-4 h-4 text-amber-500" />, admin: true }]
      : []),
    { href: '/dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4 text-[#2F67BB]" /> },
    { href: '/interview/new', label: 'Mulai', icon: <Compass className="w-4 h-4 text-[#F26A2B]" /> },
    { href: '/pricing', label: 'Paket', icon: <CreditCard className="w-4 h-4 text-[#4A8DF0]" /> },
    { href: '/profile', label: 'Profil', icon: <User className="w-4 h-4 text-[#1B2A41]" /> },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b border-[#2F67BB]/10 bg-white/95 backdrop-blur-md shadow-xs">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">

          {/* Brand Logo */}
          <Link href="/dashboard" className="flex items-center gap-2.5 group">
            <svg width="34" height="34" viewBox="0 0 512 512" aria-hidden="true" className="shrink-0 transition-transform group-hover:scale-105">
              <rect width="512" height="512" rx="110" fill="#2F67BB" />
              <path d="M176 140H336a40 40 0 0 1 40 40V290a40 40 0 0 1-40 40H250L190 388V330H176a40 40 0 0 1-40-40V180a40 40 0 0 1 40-40Z" fill="#fff" />
              <path d="M184 196 222 288 256 214 290 288 328 196" fill="none" stroke="#F26A2B" strokeWidth="26" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <div className="flex flex-col">
              <span className="font-fraunces text-xl font-bold tracking-tight text-[#1B2A41]">
                Wawancarain<span className="text-[#F26A2B]">.</span>
              </span>
              <span className="text-[11px] text-[#2F67BB] font-medium leading-none hidden sm:inline">
                Latihan Wawancara AI Fresh Graduate
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1">
            {userRole === 'ADMIN' && (
              <Link
                href="/admin"
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-bold transition-colors ${
                  pathname === '/admin' ? 'bg-[#1B2A41] text-[#FFC857]' : 'text-[#1B2A41] bg-amber-100/70 hover:bg-amber-200/80'
                }`}
              >
                <Sparkles className="w-4 h-4 text-[#F26A2B]" />
                <span>Admin</span>
              </Link>
            )}

            <Link
              href="/dashboard"
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold transition-colors ${
                pathname === '/dashboard' ? 'bg-[#EAF2FE] text-[#2F67BB]' : 'text-[#1B2A41]/80 hover:text-[#1B2A41] hover:bg-slate-100'
              }`}
            >
              <LayoutDashboard className="w-4 h-4 text-[#2F67BB]" />
              <span>Dashboard</span>
            </Link>

            <Link
              href="/interview/new"
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold transition-colors ${
                pathname === '/interview/new' ? 'bg-[#EAF2FE] text-[#2F67BB]' : 'text-[#1B2A41]/80 hover:text-[#1B2A41] hover:bg-slate-100'
              }`}
            >
              <Compass className="w-4 h-4 text-[#F26A2B]" />
              <span>Mulai</span>
            </Link>

            <Link
              href="/pricing"
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold transition-colors ${
                pathname === '/pricing' ? 'bg-[#EAF2FE] text-[#2F67BB]' : 'text-[#1B2A41]/80 hover:text-[#1B2A41] hover:bg-slate-100'
              }`}
            >
              <CreditCard className="w-4 h-4 text-[#4A8DF0]" />
              <span>Paket</span>
            </Link>

            {/* Saldo Badge */}
            {!isLoaded ? (
              <div className="ml-1 w-20 h-7 rounded-full bg-slate-200/80 animate-pulse" />
            ) : userPlan === 'pro' || userPlan === 'unlimited' ? (
              <Link
                href="/pricing"
                className="ml-1 flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-amber-500 to-[#F26A2B] text-white text-xs font-extrabold shadow-xs hover:opacity-95 transition-all"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-100" />
                <span>{proDaysRemaining > 0 ? `PRO (${proDaysRemaining} Hari)` : 'PRO Aktif'}</span>
              </Link>
            ) : sessionsRemaining !== null ? (
              <Link
                href="/pricing"
                className="ml-1 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EAF2FE] border border-[#4A8DF0]/30 text-xs font-bold text-[#2F67BB] hover:border-[#4A8DF0] transition-colors"
              >
                <span className="w-2 h-2 rounded-full bg-[#F26A2B] animate-pulse" />
                <span>{sessionsRemaining} Sesi</span>
              </Link>
            ) : null}

            <Link
              href="/profile"
              className={`ml-1 flex items-center justify-center w-8 h-8 rounded-full border transition-all overflow-hidden ${
                pathname === '/profile'
                  ? 'border-[#2F67BB] ring-2 ring-[#2F67BB]/25'
                  : 'border-slate-200 hover:border-[#2F67BB] bg-slate-50'
              }`}
            >
              {userImage ? (
                <img src={userImage} alt={userName || 'Foto Profil'} className="w-full h-full object-cover" />
              ) : (
                <User className="w-4 h-4 text-[#1B2A41]/80" />
              )}
            </Link>
          </nav>

          {/* Mobile: Saldo + Hamburger */}
          <div className="flex md:hidden items-center gap-2">
            {/* Saldo badge mini */}
            {isLoaded && (userPlan === 'pro' || userPlan === 'unlimited') ? (
              <span className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-gradient-to-r from-amber-500 to-[#F26A2B] text-white text-[11px] font-extrabold">
                <Sparkles className="w-3 h-3" />
                PRO
              </span>
            ) : isLoaded && sessionsRemaining !== null ? (
              <span className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EAF2FE] border border-[#4A8DF0]/30 text-[11px] font-bold text-[#2F67BB]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#F26A2B] animate-pulse" />
                {sessionsRemaining} Sesi
              </span>
            ) : null}

            {/* Hamburger button */}
            <button
              onClick={() => setMenuOpen((v) => !v)}
              className="p-2 rounded-lg text-[#1B2A41] hover:bg-slate-100 transition-colors"
              aria-label="Toggle menu"
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Dropdown Menu */}
      {menuOpen && (
        <div className="md:hidden fixed top-16 left-0 right-0 z-30 bg-white border-b border-[#2F67BB]/10 shadow-lg animate-in slide-in-from-top-2 duration-150">
          <nav className="max-w-6xl mx-auto px-4 py-3 flex flex-col gap-1">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-colors ${
                  pathname === link.href
                    ? 'bg-[#EAF2FE] text-[#2F67BB]'
                    : 'text-[#1B2A41]/80 hover:bg-slate-50 hover:text-[#1B2A41]'
                }`}
              >
                {link.icon}
                <span>{link.label}</span>
                {link.href === '/profile' && userImage && (
                  <img src={userImage} alt="" className="w-6 h-6 rounded-full object-cover ml-auto border border-slate-200" />
                )}
              </Link>
            ))}
          </nav>
        </div>
      )}

      {/* Overlay untuk tutup menu */}
      {menuOpen && (
        <div
          className="md:hidden fixed inset-0 z-20 bg-black/20 top-16"
          onClick={() => setMenuOpen(false)}
        />
      )}
    </>
  );
}
