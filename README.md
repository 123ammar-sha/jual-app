# Artisanal Crispy Brownies — Pre-Order WebApp

Aplikasi web pemesanan bronis kering berbasis **Full Pre-Order (PO)** dengan dukungan pembelian satuan maupun Paket PO Kardus (*mix & match*), integrasi pembayaran **Midtrans Core API** (QRIS & Virtual Account) serta **Tunai (Cash)** terkendali, kalkulator ongkos kirim berbasis jarak peta gratis (**Leaflet + OpenStreetMap + Photon/Nominatim**), dan **Auto-Purge** data privasi pembeli pasca-transaksi.

---

## Fitur Utama

### Pelanggan
- **Katalog & Spotlight Varian:** Hero Story Carousel per varian rasa dan katalog dengan mode pembelian **Beli Satuan** serta **Paket PO Kardus** (*custom mix & match*).
- **Halaman About & Delivery:** Halaman informasi brand (`/about`) dan simulasi cek ongkir interaktif berdasarkan radius & jarak (`/delivery`).
- **Keranjang & Guest Checkout:** Halaman keranjang tersendiri (`/cart`), checkout tanpa login (`/checkout`) dengan pilihan **Pickup QR** (pilih titik pickup aktif) atau **Delivery** (pin peta GPS/pencarian alamat + hitung ongkir otomatis).
- **Full Custom Payment UI & E-Receipt (`/ticket/:orderCode`):**
  - **QRIS:** Menampilkan kode QRIS + tombol download gambar QRIS + hitung mundur waktu bayar + auto-polling status 5 detik.
  - **Virtual Account:** Menampilkan nomor VA (BRI, BNI, Mandiri, Permata) + tombol salin nomor VA.
  - **Cash:** Tersedia untuk pesanan eceran ($\le 5$ pouch, tanpa paket kardus).
  - **Tiket Pengambilan:** QR Code unik `order_code` serta tombol **Hubungi Admin** ke WhatsApp.

### Panel Admin (`/admin`)
- **Autentikasi JWT:** Login berbasis tabel `admin_users` (`bcryptjs` + `jsonwebtoken`).
- **Rekap Pabrik & Kas:** Pemisahan omzet Online (`MIDTRANS PAID`) vs Tunai (`CASH PAID`), serta rekap jumlah pouch per varian untuk pesanan berstatus `READY`.
- **Pesanan & WA Sender:** Persetujuan pesanan Cash, tombol kirim nota & QR ke WhatsApp (`wa.me`), modal peta lokasi pengiriman + pintasan Google Maps, scanner QR kamera (`html5-qrcode`), dan penyelesaian pesanan (**Auto-Purge** menghapus nomor WA, alamat, dan koordinat pembeli).
- **Kelola Produk & Paket:** CRUD varian rasa (upload gambar katalog & banner cerita ke Supabase Storage / fallback lokal `public/uploads/`), toggle status `OPEN PO` / `TUTUP PO`, dan CRUD Paket PO Kardus.
- **Pengaturan Toko & Lokasi Pickup:** Atur jadwal PO/Pickup, nomor WA Admin, teks berjalan (*marquee*), titik pusat pengiriman & tarif ongkir dinamis, serta CRUD titik lokasi pickup dengan peta interaktif.

---

## Tech Stack
- **Frontend:** Vue 3 (`<script setup>`), Vite, Vue Router, Tailwind CSS, `lucide-vue-next`, `qrcode.vue`, `html5-qrcode`, `leaflet`.
- **Backend:** Express.js (ES Modules, siap Vercel Serverless Function di `/api/index.js`), `pg`, `bcryptjs`, `jsonwebtoken`, `multer`, `@supabase/supabase-js`, `midtrans-client`.
- **Database & Storage:** PostgreSQL (lokal atau Supabase) + Supabase Storage (bucket `products`).

---

## Menjalankan di Lokal

1. **Instal dependensi:**
   ```bash
   npm install
   ```
2. **Siapkan database PostgreSQL & jalankan skema:**
   ```bash
   sudo -u postgres createdb namabray
   sudo -u postgres psql -d namabray -f schema.sql
   ```
3. **Konfigurasi Environment:**
   Salin `.env.example` menjadi `.env` dan isi nilai yang diperlukan (`DATABASE_URL`, `JWT_SECRET`, `MIDTRANS_SERVER_KEY`, `MIDTRANS_CLIENT_KEY`, dll).
4. **Jalankan server:**
   - Terminal 1 (Backend API): `npm run server`
   - Terminal 2 (Frontend Vite): `npm run dev`
5. **Login Admin Default:**
   Buka `/admin`, login dengan username `admin` dan password `admin123` *(segera ganti password sebelum produksi)*.

---

## Dokumentasi Terkait
- [TESTING_GUIDE.md](./TESTING_GUIDE.md) — Panduan testing lengkap sebelum produksi.
- [DEPLOY_GUIDE.md](./DEPLOY_GUIDE.md) — Langkah-langkah deploy ke Vercel, setup Supabase, dan custom domain.
