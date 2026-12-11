# Panduan Testing Sebelum Produksi

Gunakan daftar periksa (*checklist*) berikut untuk memastikan seluruh alur bisnis, integrasi API, dan tampilan responsif berjalan sempurna sebelum aplikasi dirilis ke publik.

---

## 1. Persiapan Environment & Database
1. Pastikan seluruh tabel & kolom terbaru sudah diterapkan dengan menjalankan `schema.sql`:
   ```bash
   psql -h localhost -U postgres -d namabray -f schema.sql
   ```
2. Pastikan `.env` sudah terisi lengkap: `DATABASE_URL`, `JWT_SECRET`, `MIDTRANS_IS_PRODUCTION=false`, `MIDTRANS_SERVER_KEY`, `MIDTRANS_CLIENT_KEY`, dan (jika menguji upload cloud) `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`.
3. Jalankan backend (`npm run server`) dan frontend (`npm run dev`), lalu verifikasi `GET /api/health` mengembalikan status `200`.

---

## 2. Testing Panel Admin (`/admin`)
1. **Autentikasi JWT:**
   - Login dengan username `admin` & password `admin123` → pastikan berhasil masuk dan token tersimpan di `localStorage`.
   - Refresh halaman → pastikan tetap login tanpa diminta password ulang.
   - Uji login dengan password salah → pastikan muncul pesan error `401`.
2. **Pengaturan Toko & Ongkir (Tab *Pengaturan Toko & Pickup*):**
   - Isi **Nomor WA Admin**, **Jadwal PO**, **Jadwal Pickup**, dan **Teks Marquee**.
   - Tentukan **Titik Pusat Pengiriman** di peta (`origin_lat`, `origin_lng`), isi tarif dasar (`3000`), jarak dasar (`2`), tarif/km (`2000`), dan batas maksimal (`15`).
   - Tambah minimal 1 **Lokasi Pickup** menggunakan peta `MapPicker` → cek apakah muncul di halaman depan.
   - Uji toggle **PO DIBUKA / PO DITUTUP** → cek di halaman utama apakah tombol `TAMBAH +` otomatis nonaktif saat PO ditutup.
3. **Kelola Produk & Paket (Tab *Produk & Paket*):**
   - Tambah 2–3 varian produk beserta upload **Gambar Katalog** dan **Gambar Banner Cerita Landscape** + **Cerita Varian** (maks 170 karakter).
   - Uji tombol **Toggle Status (`OPEN PO` / `TUTUP PO`)** → pastikan varian `TUTUP PO` tidak tampil di katalog pelanggan.
   - Tambah 1 **Paket PO Kardus** (misal kapasitas 20 pouch).

---

## 3. Testing Sisi Pelanggan (Desktop & Mobile `< 640px`)
1. **Navigasi & Visual:**
   - Cek Header di layar HP: pastikan nama brand 1 baris utuh di tengah, menu hamburger berfungsi, dan *Announcement Bar* otomatis bersembunyi saat scroll ke bawah (`> 40px`).
   - Cek **Hero Story Carousel**: panah `<` dan `>` tidak menutupi teks, bergeser halus otomatis tiap 5 detik, dan tombol `PESAN SEKARANG` membuka modal detail produk.
   - Cek **Halaman About** (`/about`) dan **Delivery** (`/delivery`): uji kalkulator ongkir di `/delivery` (ketik alamat di kolom cari, tempel link Google Maps, klik *"Cek Lokasi Saya Saat Ini"*, dan pastikan peringatan merah muncul jika pin digeser melebihi `max_delivery_km`).
2. **Keranjang & Aturan Pembelian:**
   - Mode **Beli Satuan**: tambah beberapa pouch → cek badge keranjang memantul & toast muncul.
   - Mode **Paket PO Kardus**: pilih isi hingga memenuhi kapasitas (`Terpilih X / Y Pouch`) → cek di `/cart` bahwa thumbnail satuan & thumbnail paket muncul rapi.
3. **Checkout & Pembayaran (`/checkout` → `/ticket/:orderCode`):**
   - **Skenario 1 — Pickup + Cash ($\le 5$ pouch, tanpa paket):**
     - Pilih `PICKUP`, pilih lokasi pickup, ketik nomor WA setelah `+62`, pilih `Tunai (Cash)`.
     - Pastikan order masuk ke `/ticket/:orderCode` dengan stempel **`BAYAR TUNAI SAAT AMBIL`** dan QR Code.
     - Pastikan jika keranjang berisi $> 5$ pouch atau ada Paket PO Kardus, opsi `Tunai (Cash)` otomatis nonaktif.
   - **Skenario 2 — Delivery + QRIS / VA (Midtrans Core API):**
     - Pilih `DELIVERY`, geser pin di peta, pastikan ongkir otomatis berubah sesuai jarak, isi patokan alamat.
     - Pilih `QRIS` atau `Virtual Account` → diarahkan ke `/ticket/:orderCode`, tampil gambar QRIS + tombol **Download Gambar QRIS** (atau nomor VA + tombol **Salin Nomor VA**) + hitung mundur waktu bayar.
     - Uji tombol **Batalkan Pesanan** pada salah satu order `PENDING` → pastikan status berubah menjadi `PESANAN DIBATALKAN`.
     - Uji pembayaran menggunakan **Midtrans Simulator** → pastikan status di `/ticket/:orderCode` otomatis berubah menjadi **`TERVERIFIKASI LUNAS`** (via auto-polling 5 detik atau webhook) dan muncul QR Code pengambilan.

---

## 4. Testing Operasional Akhir & Auto-Purge Privasi (`/admin`)
1. Di tab **Pesanan & WA Sender**:
   - Pesanan `CASH` (`PENDING_CONFIRMATION`) → klik **Setujui Pesanan Cash** → status berubah menjadi `READY`.
   - Pesanan `DELIVERY` → klik **Lihat Lokasi Pengiriman** → pastikan modal peta menampilkan pin dan tombol **Buka di Google Maps**.
   - Klik **Kirim Nota & QR ke WA** → pastikan membuka `https://wa.me/...` berisi link tiket `/ticket/:orderCode`.
2. Di tab **Rekap Pabrik & Kas**:
   - Pastikan omzet **Online (Midtrans Paid)** dan **Tunai (Cash Paid)** terpisah akurat, dan **Rekap Belanja Pabrik** menghitung total pouch semua pesanan berstatus `READY`.
3. **Verifikasi Auto-Purge:**
   - Scan QR Code / masukkan `order_code` pada kolom **Verifikasi Pickup QR** → klik **Terima Tunai / Selesaikan**.
   - Pastikan status menjadi `COMPLETED`, dan di database kolom `customer_wa` & `address` berubah menjadi `'DELETED'` serta `delivery_lat` & `delivery_lng` menjadi `NULL`.
