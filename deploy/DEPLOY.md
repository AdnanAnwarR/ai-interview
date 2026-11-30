# Deploy Wawancarain ke VPS + Domain `wawancarain.my.id`

Panduan ini memakai:

- **Ubuntu 22.04 / 24.04** (perintah `sudo`)
- **Docker Compose** untuk app Next.js + PostgreSQL
- **Nginx** sebagai reverse proxy
- **Certbot** untuk HTTPS gratis (Let's Encrypt)

Arsitektur akhir:

```
Internet → Nginx (port 80/443, HTTPS) → 127.0.0.1:3000 (container app) → container postgres
```

> Port 3000 dan 5432 **tidak** dibuka ke internet.

---

## 0. Prasyarat

- VPS minimal **2 vCPU / 2 GB RAM** (build Next.js bisa kehabisan memori di 1 GB).
- Domain `wawancarain.my.id` sudah dibeli dan NS-nya mengarah ke registrar/DNS provider.
- Akses SSH ke VPS (`ssh root@IP_VPS`).
- Source code sudah di-push ke GitHub/GitLab (repo private boleh).

> Di mesin lokal saat ini masih banyak perubahan belum di-commit. Commit & push dulu:
>
> ```bash
> git add -A
> git commit -m "prepare production deploy"
> git push origin main
> ```

---

## 1. Arahkan domain ke VPS

Di pengaturan DNS domain `wawancarain.my.id`, buat:

| Type | Name | Value | TTL |
|------|------|-------|-----|
| A | `@` | `IP_VPS` | 300 |
| A | `www` | `IP_VPS` | 300 |

Cek propagasi dari laptop:

```bash
nslookup wawancarain.my.id
```

Harus mengembalikan IP VPS. Tunggu 5–30 menit (kadang sampai 24 jam).

---

## 2. Setup awal VPS

```bash
ssh root@IP_VPS
apt update && apt upgrade -y
```

### 2a. Buat swap (wajib kalau RAM ≤ 2 GB)

```bash
fallocate -l 2G /swapfile
chmod 600 /swapfile
mkswap /swapfile
swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab
free -h
```

### 2b. Firewall

```bash
ufw allow OpenSSH
ufw allow 'Nginx Full'
ufw --force enable
ufw status
```

Jangan buka port 3000 atau 5432.

### 2c. Install Docker + Nginx + Certbot

```bash
apt install -y ca-certificates curl gnupg git nginx certbot python3-certbot-nginx ufw

install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg \
  | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
chmod a+r /etc/apt/keyrings/docker.gpg

echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] \
https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo $VERSION_CODENAME) stable" \
  | tee /etc/apt/sources.list.d/docker.list > /dev/null

apt update
apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

systemctl enable --now docker
docker --version
docker compose version
```

---

## 3. Ambil source code

```bash
mkdir -p /var/www
cd /var/www
git clone https://github.com/USERNAME/REPO.git wawancarain
cd wawancarain
```

Ganti URL dengan repo Anda. Kalau repo private, gunakan SSH key atau Personal Access Token.

Alternatif tanpa Git (upload dari laptop):

```bash
# jalankan di laptop, dari folder project
scp -r ./* root@IP_VPS:/var/www/wawancarain/
```

Jangan ikutkan `node_modules`, `.next`, dan `.env*`.

---

## 4. Buat `.env.production`

```bash
cd /var/www/wawancarain
cp deploy/env.production.example .env.production

# generate password DB dan secret
openssl rand -hex 24     # → POSTGRES_PASSWORD + password di DATABASE_URL
openssl rand -base64 48  # → AUTH_SECRET + NEXTAUTH_SECRET

nano .env.production
chmod 600 .env.production
```

Isi minimal yang **wajib** benar:

```dotenv
POSTGRES_USER=postgres
POSTGRES_PASSWORD=<hasil openssl rand -hex 24>
POSTGRES_DB=wawancarain
DATABASE_URL="postgresql://postgres:<password_sama>@postgres:5432/wawancarain?schema=public"

AUTH_SECRET="<hasil openssl rand -base64 48>"
NEXTAUTH_SECRET="<sama dengan AUTH_SECRET>"
NEXTAUTH_URL="https://wawancarain.my.id"

GEMINI_API_KEY="..."
ANTHROPIC_API_KEY="..."
MIDTRANS_SERVER_KEY="SB-Mid-server-..."
MIDTRANS_CLIENT_KEY="SB-Mid-client-..."
NEXT_PUBLIC_MIDTRANS_CLIENT_KEY="SB-Mid-client-..."
MIDTRANS_IS_PRODUCTION="false"
NEXT_PUBLIC_MIDTRANS_IS_PRODUCTION="false"

GOOGLE_CLIENT_ID="..."
GOOGLE_CLIENT_SECRET="..."

SMTP_EMAIL="..."
SMTP_PASSWORD="..."
```

Catatan:

- `NEXTAUTH_URL` **harus** `https://wawancarain.my.id` dan **tanpa** trailing slash.
- Password DB sebaiknya hanya huruf + angka (hex) supaya tidak perlu URL-encode.
- `NEXT_PUBLIC_MIDTRANS_CLIENT_KEY` di-*inline* saat build. Kalau nilainya diubah, image harus di-build ulang.
- Jangan commit `.env.production`.

---

## 5. Build & jalankan

Dari root project di VPS:

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build
```

Cek status dan log:

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml ps
docker compose --env-file .env.production -f docker-compose.prod.yml logs -f app
```

Tunggu sampai log menampilkan `Ready` / `started server on 0.0.0.0:3000`.
Di container, `prisma db push` otomatis dijalankan saat start sehingga tabel dibuat.

Tes lokal di VPS:

```bash
curl -I http://127.0.0.1:3000
```

Harus muncul `HTTP/1.1 200` atau `307` (redirect ke login).

---

## 6. Pasang Nginx reverse proxy

```bash
cd /var/www/wawancarain
cp deploy/nginx/wawancarain.my.id.conf /etc/nginx/sites-available/

ln -sf /etc/nginx/sites-available/wawancarain.my.id.conf /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default

nginx -t
systemctl reload nginx
```

Tes HTTP dulu (belum HTTPS):

```bash
curl -I http://wawancarain.my.id
```

Kalau sudah dapat response dari app, lanjut SSL.

---

## 7. Aktifkan HTTPS (Let's Encrypt)

Pastikan DNS sudah mengarah ke VPS, lalu:

```bash
certbot --nginx -d wawancarain.my.id -d www.wawancarain.my.id --redirect
```

Ikuti prompt (isi email, setuju ToS). Certbot otomatis:

- menambahkan blok `listen 443 ssl`
- mengarahkan HTTP → HTTPS
- memasang timer renew

Tes:

```bash
curl -I https://wawancarain.my.id
certbot renew --dry-run
```

Buka `https://wawancarain.my.id` di browser.

---

## 8. Konfigurasi layanan eksternal

### Google OAuth

Di [Google Cloud Console](https://console.cloud.google.com/apis/credentials) → OAuth 2.0 Client:

- **Authorized JavaScript origins**: `https://wawancarain.my.id`
- **Authorized redirect URIs**: `https://wawancarain.my.id/api/auth/callback/google`

Simpan, lalu restart app:

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml up -d
```

### Midtrans

Dashboard Midtrans → **Settings → Payment → Notification URL**:

```
https://wawancarain.my.id/api/payments/notification
```

- Untuk **sandbox**: gunakan key `SB-Mid-...`, `MIDTRANS_IS_PRODUCTION=false`, `NEXT_PUBLIC_MIDTRANS_IS_PRODUCTION=false`, dan atur Notification URL di **Sandbox Dashboard** (`https://dashboard.sandbox.midtrans.com`).
- Untuk **production**: gunakan key live dan set kedua flag ke `true`, lalu build ulang.
- `NEXT_PUBLIC_MIDTRANS_IS_PRODUCTION` menentukan URL Snap yang dimuat browser, jadi harus ikut di-set saat build.

### SMTP (reset password)

Kalau memakai Gmail, buat **App Password** (bukan password akun), lalu isi `SMTP_EMAIL` dan `SMTP_PASSWORD`.

---

## 9. Jadikan akun Anda admin

Daftar dulu lewat `https://wawancarain.my.id/register`, lalu:

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml exec postgres \
  psql -U postgres -d wawancarain \
  -c "UPDATE \"User\" SET role='ADMIN' WHERE email='emailkamu@gmail.com';"
```

Logout lalu login ulang. Menu `/admin` akan muncul.

---

## 10. Perintah operasional

Semua perintah dijalankan dari `/var/www/wawancarain`.

```bash
# status
docker compose --env-file .env.production -f docker-compose.prod.yml ps

# log app
docker compose --env-file .env.production -f docker-compose.prod.yml logs -f app

# restart setelah ubah .env
docker compose --env-file .env.production -f docker-compose.prod.yml up -d

# stop
docker compose --env-file .env.production -f docker-compose.prod.yml down

# stop + hapus database (HATI-HATI)
docker compose --env-file .env.production -f docker-compose.prod.yml down -v
```

### Update aplikasi

```bash
cd /var/www/wawancarain
git pull
docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build
docker image prune -f
```

Data PostgreSQL aman di volume `postgres_data`; `down` tanpa `-v` tidak menghapus data.

### Backup database

```bash
mkdir -p /root/backup
docker compose --env-file .env.production -f docker-compose.prod.yml exec -T postgres \
  pg_dump -U postgres -d wawancarain -Fc \
  > /root/backup/wawancarain-$(date +%F-%H%M).dump
```

Restore:

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml exec -T postgres \
  pg_restore -U postgres -d wawancarain --clean --if-exists \
  < /root/backup/FILE.dump
```

Tambahkan backup harian lewat cron:

```bash
crontab -e
# tambahkan:
# 0 2 * * * cd /var/www/wawancarain && docker compose --env-file .env.production -f docker-compose.prod.yml exec -T postgres pg_dump -U postgres -d wawancarain -Fc > /root/backup/wawancarain-$(date +\%F).dump
```

---

## 11. Opsi: pakai Neon, bukan PostgreSQL di VPS

Kalau ingin tetap memakai database Neon (seperti `.env.local` sekarang):

1. Hapus service `postgres` dan `depends_on` dari `docker-compose.prod.yml`.
2. Set `DATABASE_URL` di `.env.production` ke connection string Neon **pooler**.
3. Jalankan ulang compose.

`src/lib/db.ts` sudah mendeteksi Neon/cloud dan mengaktifkan SSL otomatis. Untuk latensi lebih rendah, pilih region Neon terdekat (Singapore) atau tetap pakai PostgreSQL di VPS.

---

## 12. Troubleshooting

| Gejala | Penyebab umum | Solusi |
|--------|---------------|--------|
| `502 Bad Gateway` | Container app mati / belum siap | `docker compose ... ps` dan `logs app` |
| Build mati / `Killed` | RAM habis saat `next build` | Tambah swap 2 GB, build ulang |
| `redirect_uri_mismatch` Google | Redirect URI tidak persis sama | Pastikan `https://wawancarain.my.id/api/auth/callback/google` |
| Login berhasil tapi balik ke `/login` | Cookie/HTTPS tidak konsisten | `NEXTAUTH_URL` harus `https://...`, cek header proxy Nginx |
| `P1001` / Prisma tidak connect | Host DB salah | Di dalam container gunakan host `postgres`, bukan `localhost` |
| Midtrans `INVALID_SIGNATURE` | Server key sandbox/production tertukar | Samakan key + `MIDTRANS_IS_PRODUCTION` |
| Pembayaran tidak update | Notification URL belum diisi | Set `https://wawancarain.my.id/api/payments/notification` |
| Perubahan env tidak terbaca | Container belum dibuat ulang | `docker compose ... up -d` (bukan cuma restart) |
| `NEXT_PUBLIC_...` tidak berubah | Nilai di-inline saat build | Build ulang dengan `--build` |

---

## 13. Catatan keamanan sebelum publik

- **Password user saat ini disimpan plaintext** (`src/lib/auth.ts` membandingkan `user.password` langsung). Sebelum benar-benar publik, sebaiknya di-hash dengan `bcrypt`/`argon2`.
- Hapus fallback secret dan fallback Midtrans key di kode produksi.
- Aktifkan rate limit Upstash untuk endpoint AI/pembayaran.
- Jangan pernah expose port `5432` ke internet.
- Rutin backup database dan simpan di luar VPS.
