# Panduan Deploy ke Vercel & Penerapan Custom Domain

Ikuti langkah-langkah berikut untuk men-deploy aplikasi ke produksi menggunakan **Supabase**, **Vercel**, **Midtrans**, dan **Custom Domain**.

---

## Langkah 1: Siapkan Database & Storage di Supabase (Produksi)
1. Buat project baru di [supabase.com](https://supabase.com).
2. Buka **SQL Editor** → tempel seluruh isi `schema.sql` → klik **Run**.
3. **Penting (Keamanan Admin):** Ganti password default `admin` di tabel `admin_users` dengan membuat hash baru menggunakan Node.js:
   ```bash
   node -e "import('bcryptjs').then(async b => console.log(await b.default.hash('PASSWORD_BARU_ANDA', 10)))"
   ```
   Lalu jalankan query update di SQL Editor Supabase:
   ```sql
   UPDATE admin_users SET password_hash = '<HASH_BARU>' WHERE username = 'admin';
   ```
4. Buka menu **Storage** → klik **New bucket** → beri nama **`products`** → centang **Public bucket** → klik **Create bucket**.
5. Buka **Project Settings → Database** untuk menyalin **Connection String (URI)** (gunakan port `6543` Transaction Pooler untuk serverless Vercel).
6. Buka **Project Settings → API** untuk menyalin **Project URL** (`SUPABASE_URL`) dan **service_role key** (`SUPABASE_SERVICE_ROLE_KEY`).

---

## Langkah 2: Push Kode Bersih ke GitHub
Pastikan file sensitif dan hasil build (`.env`, `node_modules/`, `dist/`, `public/uploads/`) tidak ikut ter-push (sudah diatur di `.gitignore`):
```bash
git status
git add .
git commit -m "Ready for production deploy"
git push origin main
```

---

## Langkah 3: Deploy Project di Vercel
1. Login ke [vercel.com](https://vercel.com) → klik **Add New… → Project** → pilih repository GitHub Anda.
2. Pada bagian **Framework Preset**, pilih **Vite**:
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Buka bagian **Environment Variables** dan tambahkan variabel berikut:
   - `DATABASE_URL` = Connection string Supabase (Transaction Pooler)
   - `SUPABASE_URL` = URL project Supabase
   - `SUPABASE_SERVICE_ROLE_KEY` = `service_role` key Supabase
   - `JWT_SECRET` = String acak panjang (minimal 32 karakter)
   - `VITE_BRAND_NAME` = Nama toko Anda (misal: `Brownis Cinta`)
   - `MIDTRANS_IS_PRODUCTION` = `false` *(ubah ke `true` jika sudah menggunakan kunci Live Midtrans)*
   - `MIDTRANS_SERVER_KEY` = Server Key Midtrans
   - `MIDTRANS_CLIENT_KEY` = Client Key Midtrans
4. Klik **Deploy** dan tunggu hingga proses build selesai.

---

## Langkah 4: Hubungkan Webhook Midtrans
1. Buka dashboard **Midtrans** (Sandbox atau Production).
2. Masuk ke **Settings → Configuration**.
3. Isi **Payment Notification URL** dengan:
   ```text
   https://<domain-vercel-anda>/api/midtrans-webhook
   ```
4. Klik **Update**.

---

## Langkah 5: Penerapan Custom Domain di Vercel
1. Di dashboard project Vercel Anda, buka tab **Settings → Domains**.
2. Ketik nama domain Anda (misal `browniscinta.com` atau `order.browniscinta.com`) → klik **Add**.
3. Vercel akan menampilkan record DNS yang perlu dipasang di registrar domain Anda (Niagahoster, Domainesia, Cloudflare, Namecheap, dll.):
   - Untuk **root domain** (`browniscinta.com`): tambahkan **A Record** `@` mengarah ke `76.76.21.21` (atau ikuti IP terbaru yang ditampilkan Vercel).
   - Untuk **subdomain** (`www.browniscinta.com` atau `order.browniscinta.com`): tambahkan **CNAME Record** mengarah ke `cname.vercel-dns.com`.
4. Tunggu propagasi DNS (biasanya 5–30 menit). Vercel akan menerbitkan sertifikat **SSL/HTTPS otomatis**.
5. Setelah domain aktif, perbarui **Payment Notification URL** di Midtrans menjadi URL domain baru:
   ```text
   https://domainanda.com/api/midtrans-webhook
   ```
