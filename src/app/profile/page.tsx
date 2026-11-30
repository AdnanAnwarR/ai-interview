'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { signOut, useSession } from 'next-auth/react';
import { 
  User, 
  Mail, 
  Lock, 
  Camera, 
  Trash2, 
  Sparkles, 
  CreditCard, 
  Calendar, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  LogOut,
  ShieldCheck,
  ChevronRight
} from 'lucide-react';
import { AppHeader } from '@/components/shared/AppHeader';
import Link from 'next/link';

interface ProfileData {
  id: string;
  name: string;
  email: string;
  image: string | null;
  credits: number;
  plan: 'free' | 'pro';
  subscriptionUntil: string | null;
  proDaysRemaining?: number;
  lastFreeCreditAt: string | null;
  nextFreeCreditAt: string | null;
  daysUntilNext: number;
  hoursUntilNext: number;
}

export default function ProfilePage() {
  const router = useRouter();
  const { status } = useSession();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  
  // Name edit state
  const [name, setName] = useState('');
  const [isSavingName, setIsSavingName] = useState(false);

  // Password edit state
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSavingPassword, setIsSavingPassword] = useState(false);

  // Avatar upload state
  const [isUploadingImage, setIsUploadingImage] = useState(false);

  // Account deletion state
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);

  // Feedback notifications
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.replace('/login');
    }
  }, [status, router]);

  const fetchProfile = async () => {
    try {
      const res = await fetch('/api/user/profile');
      if (res.ok) {
        const data = await res.json();
        setProfile(data);
        setName(data.name || '');
      } else if (res.status === 401) {
        router.replace('/login');
      }
    } catch (err) {
      console.error('Fetch profile error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  const showNotification = (msg: string, isError = false) => {
    if (isError) {
      setErrorMessage(msg);
      setSuccessMessage(null);
    } else {
      setSuccessMessage(msg);
      setErrorMessage(null);
    }
    setTimeout(() => {
      setSuccessMessage(null);
      setErrorMessage(null);
    }, 4500);
  };

  // Hapus Akun Permanen
  const handleDeleteAccount = async () => {
    setIsDeletingAccount(true);
    try {
      const res = await fetch('/api/user/profile', {
        method: 'DELETE',
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setShowDeleteModal(false);
        showNotification(data.error || 'Gagal menghapus akun.', true);
        setIsDeletingAccount(false);
        return;
      }

      await signOut({ callbackUrl: '/login' });
    } catch {
      setShowDeleteModal(false);
      showNotification('Terjadi gangguan jaringan saat menghapus akun.', true);
      setIsDeletingAccount(false);
    }
  };

  // 1. Simpan Nama
  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showNotification('Nama tidak boleh kosong.', true);
      return;
    }

    setIsSavingName(true);
    try {
      const res = await fetch('/api/user/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim() }),
      });

      const data = await res.json();
      if (res.ok) {
        showNotification('Nama profil berhasil diperbarui.');
        fetchProfile();
      } else {
        showNotification(data.error || 'Gagal memperbarui nama.', true);
      }
    } catch {
      showNotification('Terjadi gangguan jaringan.', true);
    } finally {
      setIsSavingName(false);
    }
  };

  // 2. Unggah Gambar Foto Profil
  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showNotification('Harap pilih file gambar (JPG, PNG, atau WebP).', true);
      return;
    }

    // Maksimal 2MB
    if (file.size > 2 * 1024 * 1024) {
      showNotification('Ukuran gambar maksimal 2 MB.', true);
      return;
    }

    setIsUploadingImage(true);
    const reader = new FileReader();
    reader.onload = async () => {
      const base64Data = reader.result as string;
      try {
        const res = await fetch('/api/user/profile', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'update-image', image: base64Data }),
        });

        const data = await res.json();
        if (res.ok) {
          showNotification('Foto profil berhasil diperbarui!');
          fetchProfile();
        } else {
          showNotification(data.error || 'Gagal mengunggah foto profil.', true);
        }
      } catch {
        showNotification('Terjadi kesalahan saat mengunggah.', true);
      } finally {
        setIsUploadingImage(false);
      }
    };
    reader.readAsDataURL(file);
  };

  // Hapus Gambar Foto Profil
  const handleRemoveImage = async () => {
    if (!confirm('Apakah Anda yakin ingin menghapus foto profil?')) return;

    setIsUploadingImage(true);
    try {
      const res = await fetch('/api/user/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'update-image', image: null }),
      });

      if (res.ok) {
        showNotification('Foto profil berhasil dihapus.');
        fetchProfile();
      } else {
        showNotification('Gagal menghapus foto profil.', true);
      }
    } catch {
      showNotification('Terjadi gangguan jaringan.', true);
    } finally {
      setIsUploadingImage(false);
    }
  };

  // 3. Ganti Password
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword.trim()) {
      showNotification('Mohon masukkan kata sandi baru.', true);
      return;
    }

    if (newPassword.trim().length < 6) {
      showNotification('Kata sandi baru minimal 6 karakter.', true);
      return;
    }

    if (newPassword.trim() !== confirmPassword.trim()) {
      showNotification('Konfirmasi kata sandi tidak cocok.', true);
      return;
    }

    setIsSavingPassword(true);
    try {
      const res = await fetch('/api/user/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'change-password',
          newPassword: newPassword.trim(),
          confirmPassword: confirmPassword.trim(),
        }),
      });

      const data = await res.json();
      if (res.ok) {
        showNotification('Kata sandi berhasil diperbarui!');
        setNewPassword('');
        setConfirmPassword('');
      } else {
        showNotification(data.error || 'Gagal mengganti kata sandi.', true);
      }
    } catch {
      showNotification('Terjadi gangguan saat menyimpan kata sandi.', true);
    } finally {
      setIsSavingPassword(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5F9FF] flex flex-col">
        <AppHeader />
        <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-8 sm:py-12">
          <div className="mb-8 space-y-2.5">
            <div className="w-40 h-6 rounded-full bg-slate-200 animate-pulse" />
            <div className="w-48 h-9 rounded-xl bg-slate-200 animate-pulse" />
            <div className="w-80 max-w-full h-4 rounded-lg bg-slate-200/80 animate-pulse" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="md:col-span-1 space-y-6">
              <div className="bg-white rounded-3xl border border-[#D2E2F7] p-6 flex flex-col items-center space-y-4">
                <div className="w-28 h-28 rounded-full bg-slate-200 animate-pulse" />
                <div className="w-full h-9 rounded-xl bg-slate-200 animate-pulse" />
                <div className="w-full pt-4 border-t border-slate-100 space-y-2">
                  <div className="w-24 h-3 rounded bg-slate-200 animate-pulse" />
                  <div className="w-40 h-4 rounded bg-slate-200 animate-pulse" />
                </div>
              </div>
              <div className="bg-white rounded-3xl border border-[#D2E2F7] p-5">
                <div className="w-full h-11 rounded-2xl bg-slate-200 animate-pulse" />
              </div>
            </div>
            <div className="md:col-span-2 space-y-6">
              <div className="bg-white rounded-3xl border border-[#D2E2F7] p-6 space-y-4">
                <div className="flex justify-between">
                  <div className="w-44 h-6 rounded-lg bg-slate-200 animate-pulse" />
                  <div className="w-24 h-6 rounded-full bg-slate-200 animate-pulse" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="h-24 rounded-2xl bg-slate-100 animate-pulse" />
                  <div className="h-24 rounded-2xl bg-slate-100 animate-pulse" />
                </div>
                <div className="h-11 rounded-2xl bg-slate-200 animate-pulse" />
              </div>
              <div className="bg-white rounded-3xl border border-[#D2E2F7] p-6 space-y-4">
                <div className="w-48 h-5 rounded-lg bg-slate-200 animate-pulse" />
                <div className="h-10 rounded-xl bg-slate-100 animate-pulse" />
                <div className="w-40 h-9 rounded-xl bg-slate-200 animate-pulse" />
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const isPro = profile?.plan === 'pro';

  return (
    <div className="min-h-screen bg-[#F5F9FF] flex flex-col font-sans antialiased text-[#1B2A41]">
      <AppHeader />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-8 sm:py-12">
        {/* Header Title */}
        <div className="mb-8">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EAF2FE] text-[#2F67BB] text-xs font-bold mb-2">
            <ShieldCheck className="w-3.5 h-3.5 text-[#2F67BB]" />
            Pengaturan Akun & Profil
          </div>
          <h1 className="font-fraunces text-2xl sm:text-3xl font-bold text-[#1B2A41]">
            Profil Saya
          </h1>
          <p className="text-sm text-[#4F637E] mt-1">
            Kelola foto profil, informasi akun, saldo sesi, dan keamanan kata sandi Anda.
          </p>
        </div>

        {/* Floating Notification */}
        {successMessage && (
          <div className="mb-6 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2.5 animate-fadeIn">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div className="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2.5 animate-fadeIn">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Left Column: Avatar & Quick Info */}
          <div className="md:col-span-1 space-y-6">
            <div className="bg-white rounded-3xl border border-[#D2E2F7] p-6 shadow-sm flex flex-col items-center text-center">
              {/* Avatar Photo */}
              <div className="relative group w-28 h-28 rounded-full overflow-hidden border-4 border-[#EAF2FE] shadow-md bg-slate-100 flex items-center justify-center mb-4">
                {profile?.image ? (
                  <img
                    src={profile.image}
                    alt={profile.name || 'Foto Profil'}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User className="w-12 h-12 text-slate-400" />
                )}

                {isUploadingImage && (
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                    <Loader2 className="w-6 h-6 text-white animate-spin" />
                  </div>
                )}
              </div>

              {/* Upload & Remove Buttons */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={handleImageChange}
              />

              <div className="flex flex-col gap-2 w-full">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploadingImage}
                  className="w-full px-4 py-2 rounded-xl bg-[#EAF2FE] hover:bg-[#D4E5FC] text-[#2F67BB] text-xs font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  <span>{profile?.image ? 'Ganti Foto' : 'Unggah Foto'}</span>
                </button>

                {profile?.image && (
                  <button
                    type="button"
                    onClick={handleRemoveImage}
                    disabled={isUploadingImage}
                    className="w-full px-4 py-1.5 rounded-xl text-rose-600 hover:bg-rose-50 text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus Foto</span>
                  </button>
                )}
              </div>

              <div className="mt-4 pt-4 border-t border-slate-100 w-full text-left">
                <p className="text-xs text-slate-400 uppercase font-bold tracking-wider mb-1">Email Terdaftar</p>
                <p className="text-sm font-semibold text-[#1B2A41] truncate">{profile?.email}</p>
              </div>
            </div>

            {/* Logout Action */}
            <div className="bg-white rounded-3xl border border-[#D2E2F7] p-5 shadow-sm">
              <button
                type="button"
                onClick={() => signOut({ callbackUrl: '/login' })}
                className="w-full px-4 py-3 rounded-2xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-sm font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Keluar dari Akun</span>
              </button>
            </div>
          </div>

          {/* Right Column: Profile Details & Password */}
          <div className="md:col-span-2 space-y-6">
            {/* Status Sesi & Kuota (Sistem 1 Sesi & Menunggu 4 Hari) */}
            <div className="bg-white rounded-3xl border border-[#D2E2F7] p-6 shadow-sm">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-5">
                <div className="flex items-center gap-2.5">
                  <CreditCard className="w-5 h-5 text-[#2F67BB]" />
                  <h2 className="font-bold text-base text-[#1B2A41]">Status Kuota & Langganan</h2>
                </div>
                {isPro ? (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-gradient-to-r from-amber-500 to-[#F26A2B] text-white text-xs font-extrabold shadow-xs">
                    <Sparkles className="w-3.5 h-3.5" />
                    PRO Aktif
                  </span>
                ) : (
                  <span className="px-3 py-1 rounded-full bg-[#EAF2FE] text-[#2F67BB] text-xs font-bold border border-[#4A8DF0]/20">
                    Paket Gratis
                  </span>
                )}
              </div>

              {isPro ? (
                <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 text-xs sm:text-sm text-amber-900 space-y-1.5">
                  <p className="font-bold flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-600" />
                    Akses Tanpa Batas Aktif
                  </p>
                  <p className="text-amber-800">
                    Anda bebas melakukan simulasi wawancara kapan saja tanpa batasan kuota.
                  </p>
                  {(profile?.credits ?? 0) > 0 && (
                    <p className="text-xs text-amber-900 font-medium">
                      Kredit tersimpan: <strong>{profile?.credits} Sesi</strong> (otomatis digunakan setelah masa PRO berakhir).
                    </p>
                  )}
                  {profile?.subscriptionUntil && (
                    <div className="pt-2 border-t border-amber-200/70 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-800">
                      <span>
                        Sisa masa aktif:{' '}
                        <strong className="text-[#F26A2B]">
                          {profile.proDaysRemaining ?? 0} Hari Tersisa
                        </strong>
                      </span>
                      <span>
                        Berlaku hingga:{' '}
                        <strong>
                          {new Date(profile.subscriptionUntil).toLocaleDateString('id-ID', {
                            dateStyle: 'long',
                          })}
                        </strong>
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="p-4 rounded-2xl bg-[#F8FBFF] border border-[#D2E2F7]">
                      <span className="text-xs text-slate-500 font-medium">Sesi Latihan Tersedia</span>
                      <div className="text-2xl font-bold font-fraunces text-[#2F67BB] mt-1">
                        {profile?.credits ?? 0}{' '}
                        <span className="text-xs font-sans font-semibold text-slate-500">Sesi</span>
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl bg-[#FFFBF0] border border-[#FFE7A8]">
                      <span className="text-xs text-[#8C5E00] font-medium flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-[#F26A2B]" />
                        Kredit Gratis Berikutnya
                      </span>
                      <div className="text-lg font-bold font-fraunces text-[#925300] mt-1">
                        {profile?.credits && profile.credits > 0 ? (
                          <span>Tersedia untuk digunakan</span>
                        ) : profile?.daysUntilNext && profile.daysUntilNext > 0 ? (
                          <span>{profile.daysUntilNext} hari lagi</span>
                        ) : (
                          <span>Siap diklaim hari ini!</span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#A66E00] mt-0.5">
                        {profile?.nextFreeCreditAt &&
                          `Tersedia pada: ${new Date(profile.nextFreeCreditAt).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}`}
                      </p>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-[#EAF2FE]/60 border border-[#CBDFF9] text-xs text-[#1B2A41] flex items-start gap-2.5">
                    <Calendar className="w-4 h-4 text-[#2F67BB] shrink-0 mt-0.5" />
                    <div>
                      <strong>Ketentuan Kuota Gratis:</strong>
                      <p className="text-slate-600 mt-0.5">
                        Setiap akun mendapatkan <strong>1 sesi latihan gratis</strong> sebagai kuota awal. Kuota gratis berikutnya akan otomatis diperbarui setiap <strong>4 hari</strong> sekali.
                      </p>
                    </div>
                  </div>

                  <Link
                    href="/pricing"
                    className="w-full py-3 rounded-2xl bg-[#F26A2B] hover:bg-[#D85619] text-white text-xs sm:text-sm font-bold text-center transition-all flex items-center justify-center gap-2 shadow-sm"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Tingkatkan ke PRO (Latihan Sepuasnya Tanpa Menunggu)</span>
                    <ChevronRight className="w-4 h-4" />
                  </Link>
                </div>
              )}
            </div>

            {/* Ubah Nama Lengkap */}
            <div className="bg-white rounded-3xl border border-[#D2E2F7] p-6 shadow-sm">
              <h2 className="font-bold text-base text-[#1B2A41] mb-4 flex items-center gap-2">
                <User className="w-4 h-4 text-[#2F67BB]" />
                Informasi Nama Pengguna
              </h2>

              <form onSubmit={handleSaveName} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Nama Lengkap</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Masukkan nama lengkap Anda"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-[#2F67BB] focus:ring-2 focus:ring-[#2F67BB]/20 outline-none text-sm transition-all"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSavingName}
                  className="px-5 py-2.5 rounded-xl bg-[#2F67BB] hover:bg-[#245296] text-white text-xs font-bold transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isSavingName ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <span>Simpan Perubahan Nama</span>
                  )}
                </button>
              </form>
            </div>

            {/* Ganti Kata Sandi */}
            <div className="bg-white rounded-3xl border border-[#D2E2F7] p-6 shadow-sm">
              <h2 className="font-bold text-base text-[#1B2A41] mb-1.5 flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#F26A2B]" />
                Ganti Kata Sandi (Password)
              </h2>
              <p className="text-xs text-[#4F637E] mb-5">
                Pastikan menggunakan kombinasi kata sandi yang aman minimal 6 karakter.
              </p>

              <form onSubmit={handleChangePassword} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Kata Sandi Baru</label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-[#2F67BB] focus:ring-2 focus:ring-[#2F67BB]/20 outline-none text-sm transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">Konfirmasi Kata Sandi Baru</label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Ulangi kata sandi baru"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:border-[#2F67BB] focus:ring-2 focus:ring-[#2F67BB]/20 outline-none text-sm transition-all"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSavingPassword}
                  className="px-5 py-2.5 rounded-xl bg-[#1B2A41] hover:bg-slate-800 text-white text-xs font-bold transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isSavingPassword ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Menyimpan Sandi...</span>
                    </>
                  ) : (
                    <span>Perbarui Kata Sandi</span>
                  )}
                </button>
              </form>
            </div>

            {/* Zona Berbahaya: Hapus Akun */}
            <div className="bg-white rounded-3xl border border-rose-200 p-6 shadow-sm">
              <h2 className="font-bold text-base text-rose-700 mb-1.5 flex items-center gap-2">
                <Trash2 className="w-4 h-4 text-rose-600" />
                Hapus Akun
              </h2>
              <p className="text-xs text-slate-600 mb-5 leading-relaxed">
                Menghapus akun akan menghapus seluruh riwayat wawancara, hasil evaluasi, dan data profil Anda secara permanen. Tindakan ini tidak dapat dibatalkan.
              </p>

              <button
                type="button"
                onClick={() => setShowDeleteModal(true)}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-all flex items-center gap-2 cursor-pointer shadow-xs"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Hapus Akun Permanen</span>
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* Modal Konfirmasi Hapus Akun */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-3xl border border-rose-200 shadow-2xl p-6 sm:p-7 animate-in zoom-in-95">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 mb-4">
              <AlertCircle className="w-6 h-6" />
            </div>

            <h3 className="font-fraunces text-xl font-bold text-[#1B2A41] mb-2">
              Yakin Ingin Menghapus Akun?
            </h3>
            <p className="text-xs sm:text-sm text-[#5F6B7D] leading-relaxed mb-6">
              Semua data termasuk riwayat wawancara, skor evaluasi, dan sisa kuota untuk akun{' '}
              <strong className="text-[#1B2A41]">{profile?.email}</strong> akan dihapus permanen dan tidak bisa dikembalikan.
            </p>

            <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                disabled={isDeletingAccount}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleDeleteAccount}
                disabled={isDeletingAccount}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isDeletingAccount ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Menghapus Akun...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Ya, Hapus Permanen</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
