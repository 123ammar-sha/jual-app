-- 1. Tabel Produk / Varian Rasa Satuan (Full Pre-Order, tanpa stok)
CREATE TABLE IF NOT EXISTS products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    description TEXT NOT NULL,
    weight_info VARCHAR(50) DEFAULT '100gr',
    price INTEGER NOT NULL CHECK (price >= 0),
    image_url TEXT,
    story_image_url TEXT,
    story_text TEXT,
    is_featured_story BOOLEAN NOT NULL DEFAULT TRUE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE products ADD COLUMN IF NOT EXISTS story_image_url TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS story_text TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS is_featured_story BOOLEAN NOT NULL DEFAULT TRUE;

-- 2. Tabel Paket PO Besar / Kardus Fleksibel (Bundle Rules)
CREATE TABLE IF NOT EXISTS bundles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    description TEXT,
    required_qty INTEGER NOT NULL CHECK (required_qty > 0),
    bundle_price INTEGER NOT NULL CHECK (bundle_price >= 0),
    allowed_product_ids TEXT[] DEFAULT '{}',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE bundles ADD COLUMN IF NOT EXISTS allowed_product_ids TEXT[] DEFAULT '{}';

-- 3. Tabel Pesanan & Transaksi (Mendukung Midtrans Online & Tunai/Cash)
CREATE TABLE IF NOT EXISTS orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_code VARCHAR(30) UNIQUE NOT NULL,
    customer_name VARCHAR(100) NOT NULL,
    customer_wa VARCHAR(20) NOT NULL,
    delivery_method VARCHAR(20) NOT NULL CHECK (delivery_method IN ('PICKUP', 'DELIVERY')),
    pickup_location_name VARCHAR(150),
    address TEXT,
    delivery_lat DOUBLE PRECISION,
    delivery_lng DOUBLE PRECISION,
    scheduled_date DATE NOT NULL DEFAULT (CURRENT_DATE + INTERVAL '1 day'),
    scheduled_note VARCHAR(100),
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

CREATE INDEX IF NOT EXISTS idx_orders_order_code ON orders(order_code);

ALTER TABLE orders ADD COLUMN IF NOT EXISTS pickup_location_name VARCHAR(150);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_lat DOUBLE PRECISION;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_lng DOUBLE PRECISION;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_fee INTEGER NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_channel VARCHAR(30);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_qr_url TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_va_number VARCHAR(50);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_bank VARCHAR(30);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_expires_at TIMESTAMPTZ;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS scheduled_date DATE NOT NULL DEFAULT (CURRENT_DATE + INTERVAL '1 day');
ALTER TABLE orders ADD COLUMN IF NOT EXISTS scheduled_note VARCHAR(100);

-- 4. Tabel Detail Item Pesanan (Memecah Satuan maupun Isi Paket Kardus per Varian)
CREATE TABLE IF NOT EXISTS order_items (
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
        NEW.delivery_lat := NULL;
        NEW.delivery_lng := NULL;
        NEW.purged_at := NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_auto_purge_privacy ON orders;
CREATE TRIGGER trg_auto_purge_privacy
BEFORE UPDATE ON orders
FOR EACH ROW
EXECUTE FUNCTION purge_completed_order_privacy();

-- 6. Tabel Admin Users (Autentikasi JWT + bcryptjs)
CREATE TABLE IF NOT EXISTS admin_users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username VARCHAR(50) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'ADMIN',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seed Admin Default (username: admin, password: admin123)
INSERT INTO admin_users (username, password_hash, full_name, role)
VALUES (
    'admin',
    '$2b$10$IF.Gfxdtm65ydufrPEYDR.gG5VVjcOst30TyeaDNKGGw88QRrg5ya',
    'Administrator',
    'ADMIN'
)
ON CONFLICT (username) DO UPDATE SET password_hash = EXCLUDED.password_hash;

-- 7. Tabel Pengaturan Toko (1 baris utama)
CREATE TABLE IF NOT EXISTS store_settings (
    id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    admin_wa VARCHAR(20) NOT NULL DEFAULT '6281234567890',
    is_po_open BOOLEAN NOT NULL DEFAULT TRUE,
    cutoff_hour INTEGER NOT NULL DEFAULT 20,
    po_schedule_text VARCHAR(150) NOT NULL DEFAULT 'OPEN PO SETIAP HARI • Pesan Hari Ini, Siap Diambil / Diantar Besok (H+1)',
    pickup_schedule_text VARCHAR(150) NOT NULL DEFAULT 'Setiap Hari, 09.00–20.00 WIB',
    marquee_text TEXT NOT NULL DEFAULT 'OPEN PO SETIAP HARI • PESAN HARI INI, READY BESOK (H+1)',
    origin_lat DOUBLE PRECISION DEFAULT -7.5666,
    origin_lng DOUBLE PRECISION DEFAULT 110.8167,
    base_delivery_fee INTEGER NOT NULL DEFAULT 3000,
    free_radius_km DOUBLE PRECISION NOT NULL DEFAULT 2.0,
    price_per_km INTEGER NOT NULL DEFAULT 2000,
    max_delivery_km DOUBLE PRECISION NOT NULL DEFAULT 15.0,
    free_shipping_bundle BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS marquee_text TEXT NOT NULL DEFAULT 'BRONIS KERING RENYAH • OPEN PO SETIAP SENIN–RABU';
ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS origin_lat DOUBLE PRECISION DEFAULT -7.5666;
ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS origin_lng DOUBLE PRECISION DEFAULT 110.8167;
ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS base_delivery_fee INTEGER NOT NULL DEFAULT 3000;
ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS free_radius_km DOUBLE PRECISION NOT NULL DEFAULT 2.0;
ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS price_per_km INTEGER NOT NULL DEFAULT 2000;
ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS max_delivery_km DOUBLE PRECISION NOT NULL DEFAULT 15.0;
ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS free_shipping_bundle BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS cutoff_hour INTEGER NOT NULL DEFAULT 20;
ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS time_slots JSONB NOT NULL DEFAULT '["Pagi (09.00–12.00)", "Siang (13.00–17.00)", "Malam (18.00–20.00)"]'::jsonb;
ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS auto_schedule_enabled BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS po_open_time VARCHAR(5) NOT NULL DEFAULT '08:00';
ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS po_close_time VARCHAR(5) NOT NULL DEFAULT '20:00';

INSERT INTO store_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- 8. Tabel Lokasi Pickup / Store Offline
CREATE TABLE IF NOT EXISTS pickup_locations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(120) NOT NULL,
    address_detail TEXT NOT NULL,
    operational_hours VARCHAR(120) NOT NULL DEFAULT 'Jumat, 13.00–17.00 WIB',
    maps_link TEXT,
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE pickup_locations ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION;
ALTER TABLE pickup_locations ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION;
