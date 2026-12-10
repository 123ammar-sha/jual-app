# AGENT_INSTRUCTIONS.md — Krownies WebApp (Full-Stack & Editorial UI Blueprint)

## 1. Peran, Konteks, & Tujuan Utama

Bertindaklah sebagai **Senior Full-Stack JavaScript Developer & Lead Editorial F&B UI/UX Designer**.
Tugasmu adalah membangun MVP aplikasi web pemesanan bronis kering **Krownies** (*reseller & repackaging* bronis kering aneka varian rasa) dari nol hingga siap *deploy* ke Vercel.

* **Pendekatan Pengembangan:** *Rapid WebApp Prototyping* (langsung bangun UI & fungsionalitas di dalam kode tanpa tahap desain Figma terpisah).

* **Bahasa Pemrograman:** **JavaScript murni (ES Modules / Vanilla JS) — DILARANG menggunakan TypeScript**.

* **Target Tampilan:** *Mobile-first* di sisi pelanggan (responsif mulus di layar HP maupun desktop) serta *clean operational dashboard* di sisi Admin.

## 2. Tech Stack Wajib

* **Frontend:** Vue 3 (Composition API `<script setup>`), Vite, Vue Router, Tailwind CSS, `lucide-vue-next` (ikon garis tipis minimalis), `qrcode.vue` (untuk render QR Code tiket pengambilan), `html5-qrcode` (opsional/ringan untuk scanner QR kamera di Admin).

* **Backend:** Express.js (JavaScript murni) yang dikonfigurasi agar kompatibel berjalan sebagai **Vercel Serverless Function** (`/api/index.js`).

* **Database:** Supabase (PostgreSQL) menggunakan `@supabase/supabase-js`.

* **Payment Gateway:** Midtrans Snap (`midtrans-client`) untuk pembayaran otomatis (QRIS, Virtual Account, e-Wallet) ditambah dukungan pembayaran **Tunai (*Cash*)** terkendali.

* **Notifikasi WhatsApp:** **TANPA API WA Gateway berbayar.** Menggunakan generator tautan *Click-to-Chat* (`https://wa.me/628xxx?text=...`) yang terpusat dari satu nomor WhatsApp Admin ke nomor pembeli.

## 3. DNA Desain & Referensi UI Utama

* **Referensi Visual Utama:** `https://blackstarpastry.com/` (Black Star Pastry).

* **Instruksi Eksekusi Referensi:** Jadikan URL `https://blackstarpastry.com/` sebagai acuan utama untuk proporsi tata letak, irama tipografi, ruang kosong (*whitespace*), dan gaya editorial butik kue modern. Jika lingkungan eksekusimu mendukung akses web/browsing, tinjau struktur visual `https://blackstarpastry.com/` terlebih dahulu lalu adaptasikan (*inspired-by*, bukan menyalin mentah aset/merek) untuk merek **Krownies** dengan mematuhi **5 Pilar Visual** di bawah ini:

### Pilar 1: Layout & Ritme Ruang (*Architectural Editorial Grid*)

1. **Top Announcement Bar (`bg-[#111111] text-white h-9 flex items-center justify-center text-[10px] sm:text-[11px] uppercase tracking-[0.22em]`):**

   * Bar tipis kontras tinggi di paling atas layar menampilkan info jadwal operasional PO aktif (contoh: *"BATCH PRE-ORDER MINGGU INI DIBUKA — READY PICKUP JUMAT 15.00 WIB"*).

2. **Minimalist Sticky Header (`bg-white/95 backdrop-blur-sm border-b border-[#E5E0D8] h-16`):**

   * Tata letak 3 kolom seimbang: Kiri menu ringkas (`CATALOG`, `PAKET KARDUS`), **Tengah wajib Logo teks `KROWNIES` dengan huruf serif kapital berjarak (`tracking-[0.25em]`)**, Kanan tombol keranjang teks + ikon tipis (`CART (0)`).

3. **Full-Bleed Editorial Hero Section:**

   * Latar `#111111` atau foto *close-up* bronis kering dengan *dark scrim overlay* (`bg-black/55`), teks rata tengah dengan ruang kosong (*padding vertical* `py-20 sm:py-28`) yang sangat lega, judul serif besar, subjudul ringkas, dan satu tombol outline persegi tajam.

4. **Asymmetric / Clean Catalog Grid:**

   * Pemisahan antar bagian menggunakan ruang kosong lebar (`py-14 sm:py-20`) dan garis pemisah tipis `1px` (`border-[#E5E0D8]`), **bukan kotak-kotak bertumpuk**.

   * Grid produk 2 kolom di mobile (`grid-cols-2 gap-x-4 gap-y-10`) dan 3 kolom di desktop (`lg:grid-cols-3 gap-x-8 gap-y-14`), sehingga setiap produk punya "ruang bernapas" seperti galeri seni.

### Pilar 2: Penggunaan Background & Ikon (*Monochrome Canvas & Hairline Icons*)

1. **Aturan Background (DILARANG pakai gradient norak / warna-warni):**

   * Gunakan sistem blok warna bergantian (*alternating flat blocks*):

     * **Canvas Utama:** Pure Gallery White `#FFFFFF`.

     * **Canvas Sekunder / Latar Foto Produk:** Warm Alabaster / Stone Cream `#F7F5F0` (memberikan kesan kertas katun mahal dan kontras lembut di belakang foto bronis kering).

     * **Canvas Kontras / Hero & Footer:** Deep Obsidian `#111111` dengan teks `#FFFFFF`.

     * **Aksen Terbatas:** Warm Burnt Caramel / Gold `#B8860B` hanya untuk titik status aktif atau lencana kecil `PO BATCH`.

2. **Aturan Ikon (`lucide-vue-next` — Hairline Stroke Only):**

   * **DILARANG menggunakan ikon solid/tebal, ikon warna-warni, atau ilustrasi kartun.**

   * Seluruh ikon (keranjang, tutup sheet, panah, lokasi pickup, kurir, check) wajib menggunakan gaya **garis tipis (`:stroke-width="1.25"` atau `1.5`)** dengan warna monokrom `#111111` (atau `#FFFFFF` di atas latar gelap).

   * Lebih sering gunakan **label teks kapital berjarak** (misal: `DETAIL`, `TAMBAH +`, `TUTUP`) dibandingkan ikon berlebihan.

### Pilar 3: Sistem Tipografi (*Editorial Serif + Geometric Sans*)

Impor Google Fonts di `index.html`: **`Cormorant Garamond`** (bobot `400, 500, 600` + `italic`) dan **`Plus Jakarta Sans`** (bobot `400, 500, 600`).

1. **Display & Heading (`font-serif` -> `'Cormorant Garamond', Georgia, serif`):**

   * Digunakan untuk Hero Title (`text-4xl sm:text-5xl font-normal tracking-tight leading-[1.1]`), Judul Section (`text-2xl sm:text-3xl font-normal`), dan Nama Varian Produk (`text-lg sm:text-xl font-medium`).

   * Gunakan gaya *italic* pada kata kunci tertentu di sub-heading (misal: *"Crafted in Small Batches"*) untuk memperkuat nuansa *artisanal bakery*.

2. **UI, Deskripsi, Label, & Tombol (`font-sans` -> `'Plus Jakarta Sans', sans-serif`):**

   * **Deskripsi Produk:** `text-xs sm:text-sm text-[#5A554E] leading-relaxed font-normal`.

   * **Tombol & Label Kategori:** Wajib huruf kapital berjarak (`uppercase text-[11px] font-medium tracking-[0.18em]`).

   * **Harga & Angka Kuota:** Wajib memakai kelas **`tabular-nums`** (`text-sm font-medium tracking-wide tabular-nums`) agar posisi angka sejajar presisi.

### Pilar 4: Geometri Sudut & Garis (*Razor-Sharp Architectural Corners*)

* **ATURAN MUTLAK SUDUT (`rounded-none`):**

  * **DILARANG keras menggunakan `rounded-lg`, `rounded-xl`, `rounded-2xl`, atau `rounded-full` pada kartu produk, bingkai foto, tombol aksi, input form, maupun kotak modal.**

  * Wajib gunakan sudut tajam **`rounded-none`** (`border-radius: 0px`) di seluruh antarmuka pelanggan untuk menciptakan siluet arsitektural yang tegas, rapi, dan mewah ala *Black Star Pastry*.

* **Garis Tepi & Bayangan (*Hairline Borders, Zero Heavy Shadows*):**

  * **Hindari `shadow-md`, `shadow-lg`, dan `shadow-xl` pada kartu.**

  * Gunakan garis batas presisi `1px` (`border border-[#E5E0D8]` untuk pemisah lembut, dan `border border-[#111111]` untuk tombol interaktif serta input aktif).

### Pilar 5: Spesifikasi Gaya Card, Form, & Modal/Drawer (*Gallery Card, Minimalist Line Form, & Editorial Sheet*)

Terapkan pola komponen berikut agar tidak terlihat seperti template e-commerce pasaran:

1. **Gaya Product Card (*Frameless Gallery Card*):**

   * **Struktur Tanpa Kotak Pembungkus Berat:** Kartu produk **tidak** diberi latar belakang abu-abu atau bayangan melayang. Hanya terdiri dari:

     1. **Bingkai Foto (`aspect-[4/5] bg-[#F7F5F0] overflow-hidden relative group`):** Foto produk di tengah latar krem lembut dengan lencana teks kecil pojok kiri atas (`bg-white/90 text-[#111111] px-2.5 py-1 text-[10px] tracking-[0.15em] uppercase`, contoh: `SISA 12 POUCH`). Efek hover: `group-hover:scale-105 transition-transform duration-700 ease-out`.

     2. **Info Teks Minimalis (`pt-3.5 flex flex-col gap-1`):**

        * Baris 1: Nama Produk (`font-serif text-lg sm:text-xl text-[#111111] leading-snug`) dan Harga (`font-sans text-xs sm:text-sm text-[#111111] tabular-nums`).

        * Baris 2: Potongan deskripsi singkat 1–2 baris (`line-clamp-2 text-xs text-[#6B655E]`).

        * Baris 3 (Aksi): Tautan teks bergaris bawah halus (`underline underline-offset-4 text-[11px] uppercase tracking-[0.15em]`) untuk `LIHAT DETAIL` + tombol garis tipis `TAMBAH +` (`border border-[#111111] py-2 mt-2 text-[11px] uppercase tracking-[0.18em] hover:bg-[#111111] hover:text-white transition-colors`).

   * **Gaya Bundle Card (Paket PO Kardus):** Berlatar `#F7F5F0` dengan garis tepi `border border-[#111111]`, tipografi serif besar untuk nama paket, keterangan jumlah wajib (`ISI BEBAS MIX & MATCH 20 POUCH`), harga paket, dan tombol penuh `PILIH ISI KARDUS` (`bg-[#111111] text-white`).

2. **Gaya Form & Input (*Crisp Architectural Inputs & Radio Cards*):**

   * **Label Input:** Selalu berada di atas input dengan gaya huruf kapital kecil berjarak (`block text-[10px] uppercase tracking-[0.2em] text-[#5A554E] mb-2`).

   * **Kolom Input Teks (`<input>` & `<textarea>`):** Menggunakan latar putih bersih `#FFFFFF`, sudut tajam `rounded-none`, garis tepi tipis `border border-[#D6D0C4] px-3.5 py-3 text-sm text-[#111111] placeholder:text-[#9E978E]`, dan saat diklik (*focus*) berubah menjadi garis hitam tegas tanpa *glow* biru (`focus:outline-none focus:border-[#111111] focus:ring-0`).

   * **Pilihan Metode Terima Barang (`PICKUP` vs `DELIVERY`) & Metode Bayar (`MIDTRANS` vs `CASH`) — *Selectable Sharp Cards*:**

     * Dibuat sebagai 2 kotak berdampingan (`grid-cols-2 gap-3`) bersudut tajam `rounded-none`.

     * **State Tidak Aktif:** `border border-[#D6D0C4] bg-white text-[#5A554E]`.

     * **State Terpilih (Aktif):** `border-[1.5px] border-[#111111] bg-[#FAF8F5] text-[#111111]` dengan indikator persegi kecil hitam di sudut kanan atas.

3. **Gaya Modal, Bottom-Sheet, & Slide-Over Drawer (*Editorial Overlay*):**

   * **Backdrop Overlay:** Menggunakan lapisan gelap elegan `bg-black/45 backdrop-blur-[2px]`.

   * **Product Detail & Bundle Picker (Bottom-Sheet di Mobile / Centered Editorial Modal di Desktop):**

     * Sudut tajam `rounded-none`, latar `bg-white`, garis tepi `border-t sm:border border-[#111111]`.

     * Header modal memiliki garis bawah tipis (`border-b border-[#E5E0D8] px-5 py-4 flex items-center justify-between`) dengan tombol tutup berupa teks `TUTUP [X]` (`text-[11px] uppercase tracking-[0.18em]`).

     * Bagian bawah modal (Footer aksi) memiliki `border-t border-[#E5E0D8] bg-[#FAF8F5] p-4` berisi penghitung jumlah / kuota (`tabular-nums`) dan tombol utama `bg-[#111111] text-white rounded-none py-3.5 text-[11px] uppercase tracking-[0.2em]`.

   * **Cart Drawer (Slide-Over Kanan):** Panel geser dari sisi kanan layar (`fixed inset-y-0 right-0 w-full max-w-md bg-white border-l border-[#111111] rounded-none flex flex-col`) dengan daftar item dipisahkan oleh `divide-y divide-[#E5E0D8]`.

   * **Nota Digital / E-Receipt (`TicketView.vue`):** Kotak tunggal terpusat (`max-w-md mx-auto bg-white border border-[#111111] rounded-none p-6 sm:p-8`) dengan garis pemisah putus-putus (`border-dashed border-[#111111]/40`), stempel kotak (`TERVERIFIKASI LUNAS` untuk Online atau `BAYAR TUNAI DI LOKASI: Rp XX.XXX` untuk Cash), dan **QR Code hitam-putih kontras tinggi** di bagian tengah.

## 4. Arsitektur Database Lengkap (Supabase PostgreSQL)

Gunakan skema SQL berikut (simpan juga sebagai `schema.sql` di root proyek agar mudah dijalankan di Supabase SQL Editor):

```sql
-- 1. Tabel Produk / Varian Rasa Satuan
CREATE TABLE products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    description TEXT NOT NULL,
    weight_info VARCHAR(50) DEFAULT '100gr',
    price INTEGER NOT NULL CHECK (price >= 0),
    stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
    image_url TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Tabel Paket PO Besar / Kardus Fleksibel (Bundle Rules)
CREATE TABLE bundles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    description TEXT,
    required_qty INTEGER NOT NULL CHECK (required_qty > 0),
    bundle_price INTEGER NOT NULL CHECK (bundle_price >= 0),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Tabel Pesanan & Transaksi (Mendukung Midtrans Online & Tunai/Cash)
CREATE TABLE orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_code VARCHAR(30) UNIQUE NOT NULL,
    customer_name VARCHAR(100) NOT NULL,
    customer_wa VARCHAR(20) NOT NULL,
    delivery_method VARCHAR(20) NOT NULL CHECK (delivery_method IN ('PICKUP', 'DELIVERY')),
    address TEXT,
    shipping_cost INTEGER NOT NULL DEFAULT 0,
    total_amount INTEGER NOT NULL CHECK (total_amount >= 0),
    payment_method VARCHAR(20) NOT NULL DEFAULT 'MIDTRANS' CHECK (payment_method IN ('MIDTRANS', 'CASH')),
    midtrans_token TEXT,
    payment_status VARCHAR(20) NOT NULL DEFAULT 'PENDING' 
        CHECK (payment_status IN ('PENDING', 'UNPAID_CASH', 'PAID', 'EXPIRED', 'FAILED')),
    order_status VARCHAR(20) NOT NULL DEFAULT 'WAITING_PAYMENT' 
        CHECK (order_status IN ('WAITING_PAYMENT', 'PENDING_CONFIRMATION', 'READY', 'COMPLETED', 'CANCELLED')),
    wa_sent BOOLEAN NOT NULL DEFAULT FALSE,
    purged_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_orders_order_code ON orders(order_code);

-- 4. Tabel Detail Item Pesanan (Memecah Satuan maupun Isi Paket Kardus per Varian)
CREATE TABLE order_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES products(id),
    product_name VARCHAR(100) NOT NULL,
    bundle_label VARCHAR(100),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    price_each INTEGER NOT NULL CHECK (price_each >= 0)
);

-- 5. Trigger Auto-Purge Privasi Data (Hapus WA & Alamat saat pesanan COMPLETED)
CREATE OR REPLACE FUNCTION purge_completed_order_privacy()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.order_status = 'COMPLETED' AND OLD.order_status <> 'COMPLETED' THEN
        NEW.customer_wa := 'DELETED';
        IF NEW.address IS NOT NULL THEN
            NEW.address := 'DELETED';
        END IF;
        NEW.purged_at := NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_auto_purge_privacy
BEFORE UPDATE ON orders
FOR EACH ROW
EXECUTE FUNCTION purge_completed_order_privacy();
```

## 5. Aturan Privasi Data & Alur Bisnis Inti (Midtrans + Cash)

1. **Guest Checkout (Tanpa Akun):** Pembeli tidak perlu mendaftar atau *login*.

2. **Minimasi Data (`PICKUP` vs `DELIVERY`):**

   * Jika `delivery_method === 'PICKUP'`, input alamat **tidak ditampilkan** di form checkout dan kolom `address` wajib disimpan sebagai `NULL`.

   * Jika `delivery_method === 'DELIVERY'`, input alamat ditampilkan dan ditambahkan `shipping_cost` (misal Rp 5.000 area lokal).

3. **Alur Pembayaran Online (`payment_method === 'MIDTRANS'`):**

   * Transaksi dibuat dengan status `payment_status = 'PENDING'` dan `order_status = 'WAITING_PAYMENT'`. Setelah Midtrans mengirim *webhook* `settlement`/`capture`, status berubah menjadi `payment_status = 'PAID'`, `order_status = 'READY'`, dan `stock` di tabel `products` otomatis berkurang.

4. **Alur Pembayaran Tunai (`payment_method === 'CASH'`) — Anti-Order Fiktif:**

   * **Batasan Keamanan:** Opsi `CASH` **hanya diizinkan** untuk pesanan eceran/kecil (total kuantitas $\le 5$ *pouch* dan **tidak mengandung Paket PO Kardus / `bundle`**). Jika keranjang berisi Paket PO Kardus atau $> 5$ item, opsi `CASH` otomatis dinonaktifkan dengan keterangan *"Paket PO besar wajib pembayaran online"*.

   * **Saat Checkout Cash:** Tanpa membuka *popup* Midtrans, sistem langsung menyimpan order dengan `payment_status = 'UNPAID_CASH'` dan `order_status = 'PENDING_CONFIRMATION'`, lalu mengarahkan pembeli ke `/ticket/:orderCode` yang menampilkan **QR Code** dengan stempel **`BAYAR TUNAI SAAT AMBIL`**.

   * **Konfirmasi Admin via WA:** Di Panel Admin, pesanan `PENDING_CONFIRMATION` memiliki tombol **"Konfirmasi Cash ke WA"** (mengirim pesan konfirmasi ke pembeli) dan tombol **"Setujui & Potong Stok"** (`order_status` menjadi `'READY'` sehingga masuk ke daftar rekap kulakan pabrik).

   * **Pelunasan di Lokasi:** Saat serah terima barang & uang tunai, Admin melakukan *scan* QR Code pembeli lalu menekan **"Terima Tunai & Selesaikan"**, yang mengubah `payment_status = 'PAID'` dan `order_status = 'COMPLETED'` sekaligus memicu *auto-purge* data kontak.

5. **Pengiriman Nota & QR Code ke WhatsApp via Panel Admin (Non-Gateway):**

   * Di Panel Admin, setiap pesanan aktif (`READY` atau `PENDING_CONFIRMATION`) memiliki tombol **"Kirim Nota & QR ke WA"**.

   * Tombol ini membuka `https://wa.me/<customer_wa>?text=<encoded_message>` yang berisi rincian nota lengkap (status lunas atau tagihan tunai) beserta tautan tiket digital `https://<domain>/ticket/<order_code>`, lalu menandai `wa_sent = true`.

6. **Auto-Purge Pasca-Transaksi:**

   * Setiap kali Admin mengubah `order_status` menjadi `'COMPLETED'`, trigger PostgreSQL langsung menghapus nomor WA dan alamat pembeli menjadi `'DELETED'` sementara data omzet (terpisah antara Online Midtrans dan Tunai/Cash) serta rincian produk tetap utuh untuk laporan keuangan.

## 6. Struktur Proyek Monorepo (Siap Deploy Vercel)

Gunakan struktur direktori berikut agar *frontend* Vue 3 dan *backend* Express berjalan dalam satu proyek Vercel:

```text
/
├── api/                        # Backend Express.js (Vercel Serverless)
│   ├── index.js                # Entry point Express (export default app)
│   ├── routes/
│   │   ├── public.js           # GET katalog & bundles, POST order (Midtrans/Cash), GET ticket
│   │   ├── webhook.js          # POST notifikasi Midtrans (verifikasi signature & update stok)
│   │   └── admin.js            # Auth PIN, rekap pabrik & kas, orders, WA flag, approve cash, complete/purge, CRUD
│   └── lib/
│       ├── supabase.js         # Inisialisasi Supabase client (Service Role Key)
│       └── midtrans.js         # Inisialisasi Midtrans Snap client
├── src/                        # Frontend Vue 3 (Vite + Tailwind CSS)
│   ├── assets/
│   │   └── main.css            # Import Google Fonts (Cormorant Garamond & Plus Jakarta Sans)
│   ├── stores/
│   │   └── cart.js             # Reactive state keranjang (mendukung item satuan & paket kardus)
│   ├── components/
│   │   ├── Navbar.vue          # Announcement bar + Minimalist sticky header (Logo di tengah)
│   │   ├── ProductDetailSheet.vue  # Bottom-sheet/Modal deskripsi lengkap produk (rounded-none)
│   │   ├── BundlePickerSheet.vue   # Bottom-sheet/Modal mix & match varian untuk Paket Kardus
│   │   └── CartDrawer.vue      # Slide-over drawer keranjang belanja (rounded-none)
│   ├── views/
│   │   ├── StoreView.vue       # Halaman utama ala Black Star Pastry (Hero + Katalog + Paket)
│   │   ├── CheckoutView.vue    # Guest checkout (Pickup/Delivery & Midtrans/Cash)
│   │   ├── TicketView.vue      # Halaman E-Receipt (Lunas Online / Bayar Tunai) + QR Code
│   │   └── AdminView.vue       # Panel Admin (Rekap Pabrik & Omzet, WA Sender, Scanner, CRUD)
│   ├── router/
│   │   └── index.js            # Rute /, /checkout, /ticket/:orderCode, /admin
│   ├── App.vue
│   └── main.js
├── schema.sql                  # Skrip SQL lengkap untuk Supabase
├── vercel.json                 # Routing /api/(.*) ke /api/index.js & SPA fallback ke /index.html
├── .env.example                # Daftar environment variables yang dibutuhkan
└── package.json
```

## 7. Urutan Eksekusi Kerja (Kerjakan Bertahap & Tunggu Konfirmasi)

### Fase 1: Fondasi Proyek, Konfigurasi Vercel, & Skema SQL

* Buat `package.json` (lengkap dengan dependensi Vue 3, Tailwind CSS, `lucide-vue-next`, Express, `@supabase/supabase-js`, `midtrans-client`, `qrcode.vue`, `cors`, `dotenv`).

* Buat `vercel.json`, `.env.example`, `schema.sql`, serta konfigurasi `vite.config.js` dan `tailwind.config.js` (dengan definisi `fontFamily.serif` untuk `Cormorant Garamond` dan `fontFamily.sans` untuk `Plus Jakarta Sans`).

* **Berhenti setelah Fase 1 dan tunggu konfirmasi pengguna.**

### Fase 2: Backend API Express + Integrasi Midtrans, Cash, & Webhook

* Implementasikan `api/lib/supabase.js`, `api/lib/midtrans.js`, dan `api/index.js`.

* Implementasikan `api/routes/public.js`:

  * `GET /api/catalog`: Mengambil `products` aktif dan `bundles` aktif.

  * `POST /api/orders`: Validasi stok & aturan batas pesanan `CASH` (maks 5 item & tanpa bundle). Jika `MIDTRANS`, simpan order `PENDING`, buat transaksi Midtrans Snap, kembalikan `order_code` & `snap_token`. Jika `CASH`, simpan order `UNPAID_CASH` + `PENDING_CONFIRMATION` dan langsung kembalikan `order_code`.

  * `GET /api/tickets/:orderCode`: Mengembalikan data nota digital **tanpa menyertakan `customer_wa` dan `address`** demi keamanan privasi.

* Implementasikan `api/routes/webhook.js`:

  * `POST /api/midtrans-webhook`: Validasi SHA-512 `signature_key` Midtrans, update `payment_status = 'PAID'`, `order_status = 'READY'`, dan kurangi stok produk terkait.

* Implementasikan `api/routes/admin.js` (dengan middleware cek header `x-admin-key` terhadap `process.env.ADMIN_PASSWORD`):

  * `POST /api/admin/login`: Verifikasi password Admin.

  * `GET /api/admin/summary`: Total omzet terpisah (**Omzet Online Midtrans `PAID`** vs **Omzet Tunai `CASH` diterima**) & **Rekap Belanja Pabrik** (total qty per varian rasa dari seluruh pesanan berstatus `READY`).

  * `GET /api/admin/orders`: Daftar pesanan lengkap beserta `payment_method`, `payment_status`, dan `wa_sent`.

  * `PATCH /api/admin/orders/:id/approve-cash`: Menyetujui pesanan Cash (`order_status = 'READY'`) sekaligus mengurangi stok produk di database.

  * `PATCH /api/admin/orders/:id/wa-sent`: Menandai nota WA sudah dikirim.

  * `PATCH /api/admin/orders/:orderCode/complete`: Mengubah `payment_status = 'PAID'` (jika sebelumnya `UNPAID_CASH`) dan `order_status = 'COMPLETED'` (memicu *auto-purge* database).

  * CRUD endpoints untuk `products` dan `bundles`.

* **Berhenti setelah Fase 2 dan tunggu konfirmasi pengguna.**

### Fase 3: Frontend Pelanggan (Gaya Editorial Black Star Pastry)

* Implementasikan `index.html`, `src/assets/main.css`, `src/stores/cart.js`, dan `src/router/index.js`.

* Bangun `Navbar.vue`, `StoreView.vue`, `ProductDetailSheet.vue`, `BundlePickerSheet.vue`, dan `CartDrawer.vue` dengan mematuhi secara ketat **5 Pilar Desain di Bagian 3** (layout galeri dengan logo di tengah, background blok datar `#FFFFFF` / `#F7F5F0` / `#111111`, ikon garis tipis `lucide-vue-next` `stroke-width="1.25"`, font `Cormorant Garamond` + `Plus Jakarta Sans`, sudut tajam `rounded-none`, serta gaya card, form, dan modal/drawer butik).

* Bangun `CheckoutView.vue` (pilihan *Pickup QR* vs *Delivery*, pilihan *Bayar Online Midtrans* vs *Bayar Tunai Cash* dengan validasi batas item, integrasi `window.snap.pay` untuk Midtrans dan redirect langsung ke `/ticket/:orderCode` untuk Cash).

* Bangun `TicketView.vue` (tampilan nota digital bergaya struk butik yang menyesuaikan stempel `TERVERIFIKASI LUNAS` atau `BAYAR TUNAI SAAT AMBIL` + render **QR Code** dari `order_code` + tombol simpan/screenshot).

* **Berhenti setelah Fase 3 dan tunggu konfirmasi pengguna.**

### Fase 4: Panel Admin & Integrasi Pengiriman Nota WA

* Bangun `AdminView.vue` yang mencakup:

  1. Halaman login PIN/Password Admin (gaya input & card tajam yang konsisten).

  2. **Tab Rekap Pabrik & Kas:** Kartu jumlah *pouch* per varian rasa yang wajib dikulak, serta pemisahan ringkasan **Pemasukan Online (Midtrans)** vs **Uang Tunai (Cash)**.

  3. **Tab Pesanan & WA Sender:** Filter status (`Perlu Konfirmasi Cash`, `Siap Diambil/Dikirim`, `Selesai`), tombol **"Setujui Pesanan Cash"**, tombol **"Kirim Nota & QR ke WA"** (otomatis merangkai pesan nota + link tiket `/ticket/:orderCode` ke nomor WA pembeli), input/scanner verifikasi kode QR pickup, dan tombol **"Terima Tunai / Selesaikan & Hapus Data Kontak"** (*auto-purge*).

  4. **Tab Kelola Produk & Paket Kardus:** Form tambah/edit varian rasa, update kuota stok PO, dan atur aturan **Paket PO Kardus**.

* Berikan panduan singkat langkah *setup* Supabase, Midtrans Sandbox, dan *deploy* ke Vercel di akhir sesi.