# Deploy Wawancarain ke Vercel (plus Neon PostgreSQL)

Vercel adalah pilihan paling cepat untuk project Next.js ini. Database tetap memakai **Neon PostgreSQL** (seperti `.env.local` Anda sekarang).

> **Penting:** Vercel **Hobby gratis hanya untuk penggunaan non-komersial**. Project ini memakai Midtrans untuk pembayaran, jadi untuk produksi sebaiknya pakai **Vercel Pro** (± $20/bln). Untuk testing/coba-coba, Hobby cukup.

---

## Ringkasan alur

1. Siapkan database produksi di Neon.
2. Push schema Prisma ke database tersebut.
3. Import repo GitHub ke Vercel.
4. Isi Environment Variables.
5. Deploy.
6. Pasang domain `wawancarain.my.id`.
7. Update Google OAuth + Midtrans.

---

## 1. Siapkan database Neon

Untuk produksi, jangan pakai database development yang sudah berisi data uji.

1. Buka [neon.tech](https://neon.tech) → project Anda.
2. Buat **branch** baru bernama `production` (atau project baru).
3. Salin **connection string** dengan opsi **Pooled connection**.
4. Tambahkan `?sslmode=require` jika belum ada.

Contoh:

```text
postgresql://user:password@ep-xxxx-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require
```

Gunakan host yang mengandung **`-pooler`** agar aman untuk serverless Vercel.

---

## 2. Push schema Prisma ke Neon

Dari laptop, di folder project:

**PowerShell (Windows):**

```powershell
$env:DATABASE_URL="postgresql://user:password@ep-xxxx-pooler...neon.tech/neondb?sslmode=require"
npx prisma db push
```

**Git Bash / macOS / Linux:**

```bash
DATABASE_URL="postgresql://user:password@ep-xxxx-pooler...neon.tech/neondb?sslmode=require" npx prisma db push
```

Ini membuat semua tabel sesuai `prisma/schema.prisma`.

> Kalau nanti schema berubah, jalankan `npx prisma db push` lagi ke database produksi. Vercel **tidak** menjalankan migrasi otomatis.

---

## 3. Import repo ke Vercel

1. Buka [vercel.com/new](https://vercel.com/new).
2. Pilih **Continue with GitHub** → pilih repo `AdnanAnwarR/ai-interview`.
3. Konfigurasi:
   - **Framework Preset**: Next.js (otomatis)
   - **Root Directory**: `./`
   - **Build Command**: biarkan default (`npm run build`)
   - **Output Directory**: biarkan default
   - **Install Command**: biarkan default (`npm install`)

`package.json` sudah diubah menjadi:

```json
"build": "prisma generate && next build"
```

Jadi Prisma Client otomatis di-generate saat build Vercel.

> Kalau di Project Settings ada Build Command yang di-override menjadi `next build`, ubah kembali ke `npm run build`.

---

## 4. Environment Variables

Di Vercel: **Project → Settings → Environment Variables**.

 Tambahkan untuk **Production** (dan Preview jika perlu):

| Variable | Nilai |
|---|---|
| `DATABASE_URL` | Connection string Neon **pooled** + `?sslmode=require` |
| `AUTH_SECRET` | Hasil `openssl rand -base64 48` |
| `NEXTAUTH_SECRET` | Sama dengan `AUTH_SECRET` |
| `NEXTAUTH_URL` | `https://wawancarain.my.id` (atau `https://NAMA-PROJECT.vercel.app` dulu) |
| `GOOGLE_CLIENT_ID` | Dari Google Cloud Console |
| `GOOGLE_CLIENT_SECRET` | Dari Google Cloud Console |
| `GEMINI_API_KEY` | Google AI Studio |
| `ANTHROPIC_API_KEY` | Anthropic Console |
| `ANTHROPIC_MODEL_INTERVIEW` | `claude-haiku-5-5` |
| `ANTHROPIC_MODEL_EVALUATION` | `claude-sonnet-5-5` |
| `GROQ_API_KEY` | Groq Console |
| `MIDTRANS_SERVER_KEY` | Sandbox: `SB-Mid-server-...` (production: key live) |
| `MIDTRANS_CLIENT_KEY` | Sandbox: `SB-Mid-client-...` |
| `NEXT_PUBLIC_MIDTRANS_CLIENT_KEY` | Sama dengan client key |
| `MIDTRANS_IS_PRODUCTION` | `false` untuk sandbox, `true` setelah production aktif |
| `NEXT_PUBLIC_MIDTRANS_IS_PRODUCTION` | Samakan dengan `MIDTRANS_IS_PRODUCTION` |
| `SMTP_EMAIL` | Email pengirim |
| `SMTP_PASSWORD` | App Password (Gmail) |
| `SMTP_HOST` | `smtp.gmail.com` |
| `SMTP_PORT` | `465` |
| `UPSTASH_REDIS_REST_URL` | Opsional, tapi **disarankan** di Vercel |
| `UPSTASH_REDIS_REST_TOKEN` | Opsional |

Catatan:

- `NEXT_PUBLIC_MIDTRANS_CLIENT_KEY` **di-inline saat build**. Kalau diubah, lakukan **Redeploy**.
- `DATABASE_URL` untuk Vercel **wajib** pakai host `-pooler`. Jangan pakai direct connection.
- Jangan isi `NEXTAUTH_URL` dengan `localhost`.
- Kalau belum punya domain, pakai URL `https://NAMA-PROJECT.vercel.app` dulu, lalu ganti setelah domain aktif.

---

## 5. Deploy

Klik **Deploy**. Tunggu build selesai.

Kalau gagal, cek **Build Logs**. Penyebab umum:

| Error | Solusi |
|---|---|
| `@prisma/client did not initialize yet` | Pastikan Build Command `npm run build` (bukan `next build`) |
| `P1001` / can't reach database | `DATABASE_URL` salah atau tidak memakai pooler |
| `Environment variable not found` | Ada env yang belum diisi |
| Function timeout | Naikkan plan / optimasi request AI |

Setelah sukses, buka URL `*.vercel.app` dan tes register/login.

---

## 6. Pasang domain `wawancarain.my.id`

1. Vercel → **Project → Settings → Domains**.
2. Tambahkan:
   - `wawancarain.my.id`
   - `www.wawancarain.my.id`
3. Vercel akan menampilkan nilai DNS yang harus dipasang. Umumnya:
   - Apex (`@`): **A** → `76.76.21.21`
   - `www`: **CNAME** → `cname.vercel-dns.com`
4. Pasang di DNS registrar/Cloudflare.
5. Tunggu verifikasi. HTTPS otomatis dari Vercel.

> **Jangan** arahkan domain ke VPS dan Vercel sekaligus. Satu domain hanya boleh menuju satu tempat.
>
> Kalau memakai Cloudflare, matikan proxy (ikon awan abu-abu) saat verifikasi awal, atau ikuti petunjuk Vercel.

Setelah domain aktif, ubah `NEXTAUTH_URL` menjadi:

```text
https://wawancarain.my.id
```

Lalu **Redeploy**.

---

## 7. Update Google OAuth

Google Cloud Console → Credentials → OAuth Client:

- **Authorized JavaScript origins**:
  - `https://wawancarain.my.id`
  - `https://NAMA-PROJECT.vercel.app` (opsional untuk testing)
- **Authorized redirect URIs**:
  - `https://wawancarain.my.id/api/auth/callback/google`
  - `https://NAMA-PROJECT.vercel.app/api/auth/callback/google` (opsional)

---

## 8. Update Midtrans

Dashboard Midtrans → **Settings → Payment → Notification URL**:

```text
https://wawancarain.my.id/api/payments/notification
```

Pastikan:

- Untuk **sandbox**: pakai key `SB-Mid-...`, `MIDTRANS_IS_PRODUCTION=false`, dan `NEXT_PUBLIC_MIDTRANS_IS_PRODUCTION=false`.
- Untuk **production**: pakai key live dan ubah kedua flag menjadi `true`.
- `NEXT_PUBLIC_MIDTRANS_IS_PRODUCTION` wajib di-set sebelum build karena menentukan URL Snap (`app.sandbox.midtrans.com` vs `app.midtrans.com`).
- **Deployment Protection** Vercel dimatikan untuk production, supaya webhook Midtrans tidak diblokir.

### Kalau akun Midtrans masih dalam review

Anda **tetap bisa deploy dan testing** memakai sandbox:

1. Buka **Sandbox Dashboard** Midtrans: `https://dashboard.sandbox.midtrans.com`.
2. Ambil **Server Key** dan **Client Key** di menu **Settings → Access Keys**.
3. Set env Vercel:
   ```text
   MIDTRANS_SERVER_KEY=SB-Mid-server-xxxx
   MIDTRANS_CLIENT_KEY=SB-Mid-client-xxxx
   NEXT_PUBLIC_MIDTRANS_CLIENT_KEY=SB-Mid-client-xxxx
   MIDTRANS_IS_PRODUCTION=false
   NEXT_PUBLIC_MIDTRANS_IS_PRODUCTION=false
   ```
4. Di Sandbox Dashboard → **Settings → Payment → Notification URL**, isi:
   ```text
   https://wawancarain.my.id/api/payments/notification
   ```
5. Redeploy, lalu tes checkout dari halaman `/pricing`.
6. Simulasikan pembayaran lewat `https://simulator.sandbox.midtrans.com`.

Setelah bisnis Anda disetujui Midtrans (status review selesai), baru ganti ke **production key** dan ubah kedua flag menjadi `true`, lalu redeploy.

---

## 9. Jadikan akun admin

1. Register dulu lewat website.
2. Buka **Neon → SQL Editor**, jalankan:

```sql
UPDATE "User"
SET role = 'ADMIN'
WHERE email = 'emailkamu@gmail.com';
```

3. Logout lalu login ulang.

---

## 10. Setelah deploy

Setiap `git push` ke branch `main`, Vercel otomatis build & deploy ulang.

```bash
git add -A
git commit -m "update"
git push origin main
```

- **Rollback**: Vercel → Deployments → pilih deployment lama → **Promote to Production**.
- **Log runtime**: Vercel → Project → Logs.
- **Ganti env**: Settings → Environment Variables → ubah → **Redeploy** (env tidak berubah di deployment lama).

---

## 11. Batasan Vercel yang perlu diketahui

| Batasan | Dampak untuk Wawancarain |
|---|---|
| **Hobby non-komersial** | Project dengan pembayaran sebaiknya pakai Pro |
| **Function timeout** | Route AI sudah diset `maxDuration = 60` (batas Hobby). Kalau evaluasi sering timeout, upgrade Pro lalu naikkan ke 300 |
| **Body request 4.5 MB** | Foto profil dibatasi 2 MB di client, jadi aman. Jangan upload audio/PDF besar lewat API |
| **Tidak ada filesystem permanen** | Project ini menyimpan foto profil sebagai base64 di DB, jadi tidak masalah |
| **Koneksi DB serverless** | Wajib pakai Neon pooler + `?sslmode=require` |
| **Rate limit in-memory** | Tidak konsisten antar instance. Pakai Upstash untuk produksi |
| **SMTP** | Biasanya port 465/587 bisa. Kalau email gagal, ganti ke Resend/SendGrid (HTTP API) |
| **Deployment Protection** | Bisa memblokir webhook Midtrans; matikan untuk production |

---

## 12. Kalau nanti pindah ke VPS

Semua konfigurasi VPS tetap tersimpan:

- `docker-compose.prod.yml`
- `deploy/DEPLOY.md`
- `deploy/nginx/wawancarain.my.id.conf`

Langkah pindahnya:

1. Deploy di VPS sampai bisa diakses lewat IP.
2. Ubah DNS `wawancarain.my.id` dari Vercel ke IP VPS.
3. Pasang Nginx + Certbot.
4. Update `NEXTAUTH_URL`, Google OAuth, dan Midtrans ke domain yang sama.

Karena domain dan path callback tidak berubah, biasanya integrasi tetap jalan.
