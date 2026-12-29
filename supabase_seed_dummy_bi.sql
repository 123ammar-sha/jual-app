-- ============================================================================
-- SEEDER DATA DUMMY BUSINESS INTELLIGENCE (BI) — KING ROYAL BROWNIES CRISPY
-- Periode: 1 Januari 2026 s/d 23 Desember 2026 (1 Tahun Penuh, ~420 Transaksi)
-- Aman: Mengambil product_id & bundle_id secara dinamis dari tabel yang ada
-- ============================================================================

DO $$
DECLARE
    v_products RECORD;
    v_prod_ids UUID[];
    v_prod_names TEXT[];
    v_prod_prices INTEGER[];
    v_prod_count INTEGER;

    v_bundle_ids UUID[];
    v_bundle_names TEXT[];
    v_bundle_qtys INTEGER[];
    v_bundle_prices INTEGER[];
    v_bundle_count INTEGER;

    v_loyal_names TEXT[] := ARRAY[
        'Rina Wijaya', 'Budi Santoso', 'Siti Aminah', 'Andi Pratama',
        'Dewi Lestari', 'Hendra Kusuma', 'Nadia Putri', 'Rizky Ramadhan'
    ];
    v_potential_names TEXT[] := ARRAY[
        'Fajar Nugroho', 'Maya Sari', 'Dimas Saputra', 'Fitri Handayani',
        'Agus Setiawan', 'Laila Rahma', 'Bagus Permana', 'Intan Permata',
        'Taufik Hidayat', 'Wulan Dari', 'Eko Prasetyo', 'Sari Indah'
    ];
    v_new_names TEXT[] := ARRAY[
        'Arif Rahman', 'Cici Amelia', 'Dedi Kurniawan', 'Eva Yulianti',
        'Gilang Prakoso', 'Haniifah Zahra', 'Irfan Maulana', 'Joko Susilo',
        'Kartika Sari', 'Lukman Hakim', 'Mega Utami', 'Novianti',
        'Oki Setiawan', 'Putri Ayu', 'Qoriatul', 'Reza Pahlevi',
        'Sinta Dewi', 'Teguh Santoso'
    ];

    v_total_orders INTEGER := 420;
    v_i INTEGER;
    v_rand FLOAT;
    v_order_date TIMESTAMPTZ;
    v_day_offset INTEGER;
    v_dow INTEGER;
    v_sched_date DATE;

    v_cust_name TEXT;
    v_order_code TEXT;
    v_order_id UUID;

    v_delivery_method TEXT;
    v_shipping_cost INTEGER;
    v_payment_method TEXT;
    v_payment_channel TEXT;
    v_payment_status TEXT;
    v_order_status TEXT;

    v_is_bundle BOOLEAN;
    v_b_idx INTEGER;
    v_p1_idx INTEGER;
    v_p2_idx INTEGER;
    v_q1 INTEGER;
    v_q2 INTEGER;
    v_subtotal INTEGER;
    v_total_amount INTEGER;
    v_rem_qty INTEGER;
    v_price_each INTEGER;
BEGIN
    -- 1. Ambil produk aktif secara dinamis
    SELECT
        ARRAY_AGG(id ORDER BY created_at ASC),
        ARRAY_AGG(name ORDER BY created_at ASC),
        ARRAY_AGG(price ORDER BY created_at ASC)
    INTO v_prod_ids, v_prod_names, v_prod_prices
    FROM products
    WHERE is_active = TRUE;

    v_prod_count := COALESCE(ARRAY_LENGTH(v_prod_ids, 1), 0);
    IF v_prod_count = 0 THEN
        RAISE EXCEPTION 'Tabel products kosong! Tambahkan minimal 1 produk aktif terlebih dahulu.';
    END IF;

    -- 2. Ambil paket kardus aktif secara dinamis
    SELECT
        ARRAY_AGG(id ORDER BY created_at ASC),
        ARRAY_AGG(name ORDER BY created_at ASC),
        ARRAY_AGG(required_qty ORDER BY created_at ASC),
        ARRAY_AGG(bundle_price ORDER BY created_at ASC)
    INTO v_bundle_ids, v_bundle_names, v_bundle_qtys, v_bundle_prices
    FROM bundles
    WHERE is_active = TRUE;

    v_bundle_count := COALESCE(ARRAY_LENGTH(v_bundle_ids, 1), 0);

    -- 3. Generate 420 transaksi sepanjang 1 tahun (1 Jan 2026 - 23 Des 2026)
    -- Total hari: 356 hari (1 Jan s/d 23 Des 2026) dengan tren pertumbuhan bertahap
    FOR v_i IN 1..v_total_orders LOOP
        IF v_i <= 120 THEN
            -- Q1 (Jan - Mar 2026: hari 0..89)
            v_day_offset := FLOOR(RANDOM() * 90)::INTEGER;
        ELSIF v_i <= 210 THEN
            -- Q2 (Apr - Jun 2026: hari 90..180)
            v_day_offset := 90 + FLOOR(RANDOM() * 91)::INTEGER;
        ELSIF v_i <= 310 THEN
            -- Q3 (Jul - Sep 2026: hari 181..272)
            v_day_offset := 181 + FLOOR(RANDOM() * 92)::INTEGER;
        ELSE
            -- Q4 (Okt - 23 Des 2026: hari 273..356)
            v_day_offset := 273 + FLOOR(RANDOM() * 84)::INTEGER;
        END IF;

        v_order_date := ('2026-01-01 09:00:00+07'::TIMESTAMPTZ)
                        + (v_day_offset || ' days')::INTERVAL
                        + (FLOOR(RANDOM() * 11) || ' hours')::INTERVAL
                        + (FLOOR(RANDOM() * 59) || ' minutes')::INTERVAL;

        -- Dorong sebagian transaksi hari kerja ke akhir pekan (Jumat-Minggu) agar pola kuliner terlihat
        v_dow := EXTRACT(DOW FROM v_order_date)::INTEGER;
        IF v_dow IN (1, 2, 3) AND RANDOM() < 0.45 THEN
            v_order_date := v_order_date + INTERVAL '3 days';
            IF v_order_date > '2026-12-23 20:00:00+07'::TIMESTAMPTZ THEN
                v_order_date := '2026-12-20 14:00:00+07'::TIMESTAMPTZ;
            END IF;
        END IF;

        v_sched_date := (v_order_date AT TIME ZONE 'Asia/Jakarta')::DATE + 1;

        -- Pilih segmen pelanggan (Loyal ~42% tx, Potensial ~35% tx, Baru ~23% tx)
        v_rand := RANDOM();
        IF v_rand < 0.42 THEN
            v_cust_name := v_loyal_names[1 + FLOOR(RANDOM() * ARRAY_LENGTH(v_loyal_names, 1))::INTEGER];
        ELSIF v_rand < 0.77 THEN
            v_cust_name := v_potential_names[1 + FLOOR(RANDOM() * ARRAY_LENGTH(v_potential_names, 1))::INTEGER];
        ELSE
            v_cust_name := v_new_names[1 + FLOOR(RANDOM() * ARRAY_LENGTH(v_new_names, 1))::INTEGER];
        END IF;

        v_order_code := 'DMY-' || TO_CHAR(v_order_date AT TIME ZONE 'Asia/Jakarta', 'YYYYMMDD') || '-' || LPAD(v_i::TEXT, 3, '0');

        -- Distribusi pengiriman: 60% PICKUP, 40% DELIVERY
        IF RANDOM() < 0.60 THEN
            v_delivery_method := 'PICKUP';
            v_shipping_cost := 0;
        ELSE
            v_delivery_method := 'DELIVERY';
            v_shipping_cost := (3 + FLOOR(RANDOM() * 4)::INTEGER) * 2000;
        END IF;

        -- Kategori pembelian: 70% Eceran, 30% Paket Kardus (jika tersedia)
        v_is_bundle := (v_bundle_count > 0 AND RANDOM() < 0.30);

        -- Distribusi pembayaran: 75% MIDTRANS (QRIS), 25% CASH (hanya eceran)
        IF NOT v_is_bundle AND RANDOM() < 0.25 THEN
            v_payment_method := 'CASH';
            v_payment_channel := 'CASH';
        ELSE
            v_payment_method := 'MIDTRANS';
            v_payment_channel := 'QRIS';
        END IF;

        -- Distribusi status: 80% COMPLETED, 10% READY/PAID, 5% PENDING_CONFIRMATION, 5% CANCELLED
        v_rand := RANDOM();
        IF v_rand < 0.80 THEN
            v_order_status := 'COMPLETED';
            v_payment_status := 'PAID';
        ELSIF v_rand < 0.90 THEN
            v_order_status := 'READY';
            v_payment_status := 'PAID';
        ELSIF v_rand < 0.95 THEN
            v_order_status := 'PENDING_CONFIRMATION';
            v_payment_status := 'UNPAID_CASH';
            v_payment_method := 'CASH';
            v_payment_channel := 'CASH';
        ELSE
            v_order_status := 'CANCELLED';
            v_payment_status := 'FAILED';
        END IF;

        -- Hitung item & subtotal
        v_subtotal := 0;
        v_p1_idx := 1;
        v_p2_idx := CASE WHEN v_prod_count > 1 THEN 2 ELSE 1 END;

        IF v_is_bundle THEN
            v_b_idx := 1 + FLOOR(RANDOM() * v_bundle_count)::INTEGER;
            v_subtotal := v_bundle_prices[v_b_idx];
        ELSE
            v_p1_idx := 1 + FLOOR(RANDOM() * v_prod_count)::INTEGER;
            v_q1 := 1 + FLOOR(RANDOM() * 3)::INTEGER;
            v_subtotal := v_prod_prices[v_p1_idx] * v_q1;

            -- 65% peluang membeli 2 varian sekaligus (untuk Market Basket Analysis)
            IF v_prod_count > 1 AND RANDOM() < 0.65 THEN
                v_p2_idx := 1 + FLOOR(RANDOM() * v_prod_count)::INTEGER;
                IF v_p2_idx = v_p1_idx THEN
                    v_p2_idx := CASE WHEN v_p1_idx = v_prod_count THEN 1 ELSE v_p1_idx + 1 END;
                END IF;
                v_q2 := 1 + FLOOR(RANDOM() * 2)::INTEGER;
                v_subtotal := v_subtotal + (v_prod_prices[v_p2_idx] * v_q2);
            ELSE
                v_q2 := 0;
            END IF;
        END IF;

        v_total_amount := v_subtotal + v_shipping_cost;

        INSERT INTO orders (
            order_code, customer_name, customer_wa, delivery_method,
            pickup_location_name, address, shipping_cost, delivery_fee,
            total_amount, payment_method, payment_channel, payment_status,
            order_status, scheduled_date, scheduled_note, wa_sent, created_at
        ) VALUES (
            v_order_code,
            v_cust_name,
            CASE WHEN v_order_status = 'COMPLETED' THEN 'DELETED' ELSE '6281234567890' END,
            v_delivery_method,
            CASE WHEN v_delivery_method = 'PICKUP' THEN 'Titik Pickup Utama' ELSE NULL END,
            CASE WHEN v_delivery_method = 'DELIVERY' THEN CASE WHEN v_order_status = 'COMPLETED' THEN 'DELETED' ELSE 'Jl. Contoh No. 12' END ELSE NULL END,
            v_shipping_cost,
            v_shipping_cost,
            v_total_amount,
            v_payment_method,
            v_payment_channel,
            v_payment_status,
            v_order_status,
            v_sched_date,
            'Siang (13.00–17.00)',
            TRUE,
            v_order_date
        )
        RETURNING id INTO v_order_id;

        -- Insert order_items
        IF v_is_bundle THEN
            v_rem_qty := v_bundle_qtys[v_b_idx];
            v_price_each := ROUND(v_bundle_prices[v_b_idx]::NUMERIC / GREATEST(v_rem_qty, 1));
            IF v_prod_count > 1 THEN
                v_q1 := CEIL(v_rem_qty / 2.0)::INTEGER;
                v_q2 := v_rem_qty - v_q1;
                INSERT INTO order_items (order_id, product_id, product_name, bundle_label, quantity, price_each)
                VALUES (v_order_id, v_prod_ids[1], v_prod_names[1], v_bundle_names[v_b_idx], v_q1, v_price_each);
                IF v_q2 > 0 THEN
                    INSERT INTO order_items (order_id, product_id, product_name, bundle_label, quantity, price_each)
                    VALUES (v_order_id, v_prod_ids[2], v_prod_names[2], v_bundle_names[v_b_idx], v_q2, v_price_each);
                END IF;
            ELSE
                INSERT INTO order_items (order_id, product_id, product_name, bundle_label, quantity, price_each)
                VALUES (v_order_id, v_prod_ids[1], v_prod_names[1], v_bundle_names[v_b_idx], v_rem_qty, v_price_each);
            END IF;
        ELSE
            INSERT INTO order_items (order_id, product_id, product_name, bundle_label, quantity, price_each)
            VALUES (v_order_id, v_prod_ids[v_p1_idx], v_prod_names[v_p1_idx], NULL, v_q1, v_prod_prices[v_p1_idx]);

            IF v_q2 > 0 THEN
                INSERT INTO order_items (order_id, product_id, product_name, bundle_label, quantity, price_each)
                VALUES (v_order_id, v_prod_ids[v_p2_idx], v_prod_names[v_p2_idx], NULL, v_q2, v_prod_prices[v_p2_idx]);
            END IF;
        END IF;
    END LOOP;
END $$;

-- ============================================================================
-- PEMBERSIHAN CEPAT SETELAH PRESENTASI SELESAI:
-- Jalankan perintah di bawah ini untuk menghapus seluruh data dummy BI:
--
-- DELETE FROM orders WHERE order_code LIKE 'DMY-%';
-- ============================================================================
