// Konfigurasi Paket & Harga Wawancarain
// Terpusat dan sinkron 100% antara tampilan website & checkout payment gateway

export interface PricingPlan {
  id: string;
  name: string;
  tagline: string;
  price: number;
  formattedPrice: string;
  originalPrice?: number;
  formattedOriginalPrice?: string;
  discountPercent?: number;
  periodText?: string;
  type: 'credits' | 'subscription';
  sessions?: number;
  subscriptionDays?: number;
  isPopular?: boolean;
  badge?: string;
  features: string[];
}

export const PRICING_CONFIG: {
  currency: string;
  plans: PricingPlan[];
} = {
  currency: 'IDR',
  plans: [
    {
      id: 'single_session',
      name: '1 Sesi Latihan',
      tagline: 'Cocok untuk persiapan kilat H-1 wawancara',
      price: 10000,
      formattedPrice: 'Rp 10.000',
      originalPrice: 50000,
      formattedOriginalPrice: 'Rp 50.000',
      discountPercent: 80,
      periodText: 'sekali bayar (+1 sesi)',
      type: 'credits',
      sessions: 1,
      isPopular: false,
      badge: 'Starter',
      features: [
        '1 Sesi wawancara interaktif (hingga 10 pertanyaan)',
        'Mode suara realistis (Web Speech id-ID)',
        'Subtitle streaming realtime',
        'Laporan evaluasi STAR lengkap',
        'Nilai & feedback rinci untuk setiap jawaban',
        'Unduh hasil wawancara ke PDF',
      ],
    },
    {
      id: 'pack_5_sessions',
      name: 'Paket 5 Sesi (Siap Kerja)',
      tagline: 'Paling diminati fresh graduate menjelang seleksi kerja',
      price: 40000,
      formattedPrice: 'Rp 40.000',
      originalPrice: 100000,
      formattedOriginalPrice: 'Rp 100.000',
      discountPercent: 60,
      periodText: 'sekali bayar (Rp 8.000 / sesi)',
      type: 'credits',
      sessions: 5,
      isPopular: true,
      badge: 'Paling Populer',
      features: [
        '5 Sesi wawancara fleksibel (kapan saja)',
        'Pilihan gaya HRD (Ramah, Tegas, Stress Interview)',
        'Simulasi untuk berbagai posisi & perusahaan target',
        'Grafik radar perkembangan 5 rubrik kompetensi',
        'Contoh jawaban ideal per pertanyaan',
        'Akses unduh ringkasan PDF selamanya',
        'Prioritas pemrosesan AI',
      ],
    },
    {
      id: 'unlimited_monthly',
      name: 'Langganan 1 Bulan (PRO)',
      tagline: 'Latihan intensif tanpa batas selama 30 hari penuh',
      price: 99000,
      formattedPrice: 'Rp 99.000',
      originalPrice: 150000,
      formattedOriginalPrice: 'Rp 150.000',
      discountPercent: 34,
      periodText: 'per bulan (bebas latihan sepuasnya)',
      type: 'subscription',
      subscriptionDays: 30,
      sessions: 999,
      isPopular: false,
      badge: 'Akses PRO',
      features: [
        'Sesi latihan tanpa batas (unlimited) selama 30 hari',
        'Status akun resmi berubah menjadi PRO',
        'Bebas coba seluruh gaya pewawancara',
        'Mode audio & webcam lokal picture-in-picture',
        'Analisis riwayat komprehensif di dashboard',
        'Rekomendasi jawaban terbaik berbasis framework STAR',
        'Dukungan prioritas & pembaruan bank pertanyaan',
      ],
    },
  ],
};

export function getPackageById(packageId: string): PricingPlan | undefined {
  return PRICING_CONFIG.plans.find(
    (p) => p.id === packageId || (packageId === 'pro_pack' && p.id === 'pack_5_sessions')
  );
}
