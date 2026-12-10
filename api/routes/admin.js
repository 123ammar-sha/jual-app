import { Router } from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query, withTransaction } from '../lib/db.js';
import { supabase } from '../lib/supabase.js';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });
const JWT_SECRET = process.env.JWT_SECRET || 'namabray-dev-jwt-secret';

function requireAdmin(req, res, next) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!token) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  try {
    req.admin = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: 'Sesi admin berakhir, silakan login ulang' });
  }
}

// POST /api/admin/login (Tabel admin_users + bcryptjs + JWT)
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'Username dan password wajib diisi' });
    }
    const result = await query(
      'SELECT id, username, password_hash, full_name, role FROM admin_users WHERE username = $1',
      [username.trim()]
    );
    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Username atau password salah' });
    }
    const user = result.rows[0];
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Username atau password salah' });
    }
    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role },
      JWT_SECRET,
      { expiresIn: '7d' }
    );
    res.json({
      token,
      user: { username: user.username, full_name: user.full_name, role: user.role }
    });
  } catch (err) {
    console.error('POST /api/admin/login error:', err);
    res.status(500).json({ error: 'Gagal login' });
  }
});

router.use(requireAdmin);

// POST /api/admin/upload (Supabase Storage jika tersedia, fallback ke public/uploads lokal)
router.post('/upload', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'File gambar tidak ditemukan' });
    }

    const ext = req.file.originalname.split('.').pop() || 'jpg';
    const fileName = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;

    if (supabase) {
      const { error: uploadError } = await supabase.storage
        .from('products')
        .upload(fileName, req.file.buffer, {
          contentType: req.file.mimetype,
          upsert: false
        });

      if (uploadError) {
        return res.status(500).json({ error: uploadError.message });
      }

      const { data } = supabase.storage.from('products').getPublicUrl(fileName);
      return res.json({ publicUrl: data.publicUrl });
    }

    // Fallback lokal: simpan ke public/uploads/
    const uploadDir = path.resolve(process.cwd(), 'public', 'uploads');
    await fs.mkdir(uploadDir, { recursive: true });
    await fs.writeFile(path.join(uploadDir, fileName), req.file.buffer);
    return res.json({ publicUrl: `/uploads/${fileName}` });
  } catch (err) {
    console.error('POST /api/admin/upload error:', err);
    res.status(500).json({ error: 'Gagal mengunggah gambar' });
  }
});

// GET /api/admin/summary
router.get('/summary', async (_req, res) => {
  try {
    const [revenueRes, recapRes] = await Promise.all([
      query(`
        SELECT
          COALESCE(SUM(CASE WHEN payment_method = 'MIDTRANS' AND payment_status = 'PAID' THEN total_amount ELSE 0 END), 0)::int AS online_revenue,
          COALESCE(SUM(CASE WHEN payment_method = 'CASH' AND payment_status = 'PAID' THEN total_amount ELSE 0 END), 0)::int AS cash_revenue
        FROM orders
      `),
      query(`
        SELECT oi.product_id, oi.product_name, SUM(oi.quantity)::int AS total_qty
        FROM order_items oi
        JOIN orders o ON o.id = oi.order_id
        WHERE o.order_status = 'READY'
        GROUP BY oi.product_id, oi.product_name
        ORDER BY total_qty DESC
      `)
    ]);

    res.json({
      online_revenue: revenueRes.rows[0].online_revenue,
      cash_revenue: revenueRes.rows[0].cash_revenue,
      factory_recap: recapRes.rows
    });
  } catch (err) {
    console.error('GET /api/admin/summary error:', err);
    res.status(500).json({ error: 'Gagal memuat ringkasan' });
  }
});

// GET /api/admin/orders
router.get('/orders', async (_req, res) => {
  try {
    const ordersRes = await query(
      `SELECT id, order_code, customer_name, customer_wa, delivery_method,
              pickup_location_name, address, delivery_lat, delivery_lng,
              shipping_cost, total_amount, payment_method, payment_status,
              order_status, wa_sent, purged_at, created_at
       FROM orders
       ORDER BY created_at DESC`
    );

    const itemsRes = await query(
      'SELECT order_id, product_id, product_name, bundle_label, quantity, price_each FROM order_items'
    );

    const itemsByOrder = new Map();
    for (const item of itemsRes.rows) {
      if (!itemsByOrder.has(item.order_id)) itemsByOrder.set(item.order_id, []);
      itemsByOrder.get(item.order_id).push(item);
    }

    const orders = ordersRes.rows.map((o) => ({
      ...o,
      items: itemsByOrder.get(o.id) || []
    }));

    res.json({ orders });
  } catch (err) {
    console.error('GET /api/admin/orders error:', err);
    res.status(500).json({ error: 'Gagal memuat daftar pesanan' });
  }
});

// PATCH /api/admin/orders/:id/approve-cash (Full PO, tanpa potong stok)
router.patch('/orders/:id/approve-cash', async (req, res) => {
  try {
    const { id } = req.params;
    await withTransaction(async (client) => {
      const orderRes = await client.query(
        'SELECT id, order_status FROM orders WHERE id = $1 FOR UPDATE',
        [id]
      );
      if (orderRes.rows.length === 0) {
        throw { status: 404, message: 'Pesanan tidak ditemukan' };
      }
      if (orderRes.rows[0].order_status !== 'PENDING_CONFIRMATION') {
        throw { status: 400, message: 'Pesanan tidak dalam status menunggu konfirmasi' };
      }
      await client.query(`UPDATE orders SET order_status = 'READY' WHERE id = $1`, [id]);
    });

    res.json({ ok: true });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ error: err.message });
    console.error('PATCH approve-cash error:', err);
    res.status(500).json({ error: 'Gagal menyetujui pesanan cash' });
  }
});

// PATCH /api/admin/orders/:id/wa-sent
router.patch('/orders/:id/wa-sent', async (req, res) => {
  try {
    await query('UPDATE orders SET wa_sent = TRUE WHERE id = $1', [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Gagal memperbarui status WA' });
  }
});

// PATCH /api/admin/orders/:orderCode/complete
router.patch('/orders/:orderCode/complete', async (req, res) => {
  try {
    const { orderCode } = req.params;
    const result = await query(
      `UPDATE orders
       SET payment_status = CASE WHEN payment_status = 'UNPAID_CASH' THEN 'PAID' ELSE payment_status END,
           order_status = 'COMPLETED'
       WHERE order_code = $1 AND order_status <> 'COMPLETED'
       RETURNING order_code, order_status, payment_status, purged_at`,
      [orderCode]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Pesanan tidak ditemukan atau sudah selesai' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Gagal menyelesaikan pesanan' });
  }
});

// CRUD Products (tanpa stock)
router.get('/products', async (_req, res) => {
  try {
    const result = await query('SELECT * FROM products ORDER BY created_at ASC');
    res.json({ products: result.rows });
  } catch (err) {
    res.status(500).json({ error: 'Gagal memuat produk' });
  }
});

router.post('/products', async (req, res) => {
  try {
    const {
      name,
      description,
      weight_info = '100gr',
      price,
      image_url = null,
      story_image_url = null,
      story_text = null,
      is_featured_story = true,
      is_active = true
    } = req.body;
    const result = await query(
      `INSERT INTO products (name, description, weight_info, price, image_url, story_image_url, story_text, is_featured_story, is_active)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [
        name,
        description,
        weight_info,
        Number(price),
        image_url,
        story_image_url,
        story_text,
        Boolean(is_featured_story),
        Boolean(is_active)
      ]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Gagal menambah produk' });
  }
});

router.put('/products/:id', async (req, res) => {
  try {
    const {
      name,
      description,
      weight_info,
      price,
      image_url,
      story_image_url,
      story_text,
      is_featured_story,
      is_active
    } = req.body;
    const result = await query(
      `UPDATE products
       SET name = $1, description = $2, weight_info = $3, price = $4, image_url = $5,
           story_image_url = $6, story_text = $7, is_featured_story = $8, is_active = $9
       WHERE id = $10 RETURNING *`,
      [
        name,
        description,
        weight_info,
        Number(price),
        image_url,
        story_image_url || null,
        story_text || null,
        Boolean(is_featured_story),
        Boolean(is_active),
        req.params.id
      ]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Gagal memperbarui produk' });
  }
});

router.patch('/products/:id/toggle', async (req, res) => {
  try {
    const result = await query(
      'UPDATE products SET is_active = NOT is_active WHERE id = $1 RETURNING *',
      [req.params.id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Gagal mengubah status PO produk' });
  }
});

router.delete('/products/:id', async (req, res) => {
  try {
    await query('DELETE FROM products WHERE id = $1', [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Gagal menghapus produk' });
  }
});

// CRUD Bundles
router.get('/bundles', async (_req, res) => {
  try {
    const result = await query('SELECT * FROM bundles ORDER BY created_at ASC');
    res.json({ bundles: result.rows });
  } catch (err) {
    res.status(500).json({ error: 'Gagal memuat paket' });
  }
});

router.post('/bundles', async (req, res) => {
  try {
    const { name, description = '', required_qty, bundle_price, is_active = true } = req.body;
    const result = await query(
      `INSERT INTO bundles (name, description, required_qty, bundle_price, is_active)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [name, description, Number(required_qty), Number(bundle_price), Boolean(is_active)]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Gagal menambah paket' });
  }
});

router.put('/bundles/:id', async (req, res) => {
  try {
    const { name, description, required_qty, bundle_price, is_active } = req.body;
    const result = await query(
      `UPDATE bundles
       SET name = $1, description = $2, required_qty = $3, bundle_price = $4, is_active = $5
       WHERE id = $6 RETURNING *`,
      [name, description, Number(required_qty), Number(bundle_price), Boolean(is_active), req.params.id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Gagal memperbarui paket' });
  }
});

router.delete('/bundles/:id', async (req, res) => {
  try {
    await query('DELETE FROM bundles WHERE id = $1', [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Gagal menghapus paket' });
  }
});

// Store Settings
router.get('/settings', async (_req, res) => {
  try {
    const result = await query('SELECT * FROM store_settings WHERE id = 1');
    res.json({ settings: result.rows[0] || null });
  } catch (err) {
    res.status(500).json({ error: 'Gagal memuat pengaturan' });
  }
});

router.put('/settings', async (req, res) => {
  try {
    const {
      admin_wa,
      is_po_open,
      po_schedule_text,
      pickup_schedule_text,
      marquee_text,
      origin_lat,
      origin_lng,
      base_delivery_fee,
      free_radius_km,
      price_per_km,
      max_delivery_km,
      free_shipping_bundle
    } = req.body;
    const result = await query(
      `UPDATE store_settings
       SET admin_wa = $1, is_po_open = $2, po_schedule_text = $3, pickup_schedule_text = $4,
           marquee_text = $5, origin_lat = $6, origin_lng = $7, base_delivery_fee = $8,
           free_radius_km = $9, price_per_km = $10, max_delivery_km = $11,
           free_shipping_bundle = $12, updated_at = NOW()
       WHERE id = 1 RETURNING *`,
      [
        admin_wa,
        Boolean(is_po_open),
        po_schedule_text,
        pickup_schedule_text,
        marquee_text || '',
        origin_lat != null ? Number(origin_lat) : -7.5666,
        origin_lng != null ? Number(origin_lng) : 110.8167,
        Number(base_delivery_fee ?? 3000),
        Number(free_radius_km ?? 2.0),
        Number(price_per_km ?? 2000),
        Number(max_delivery_km ?? 15.0),
        Boolean(free_shipping_bundle)
      ]
    );
    res.json({ settings: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Gagal menyimpan pengaturan' });
  }
});

// CRUD Pickup Locations
router.get('/pickup-locations', async (_req, res) => {
  try {
    const result = await query('SELECT * FROM pickup_locations ORDER BY created_at ASC');
    res.json({ pickup_locations: result.rows });
  } catch (err) {
    res.status(500).json({ error: 'Gagal memuat lokasi pickup' });
  }
});

router.post('/pickup-locations', async (req, res) => {
  try {
    const {
      name,
      address_detail,
      operational_hours,
      maps_link = null,
      latitude = null,
      longitude = null,
      is_active = true
    } = req.body;
    const result = await query(
      `INSERT INTO pickup_locations (name, address_detail, operational_hours, maps_link, latitude, longitude, is_active)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [
        name,
        address_detail,
        operational_hours,
        maps_link,
        latitude != null ? Number(latitude) : null,
        longitude != null ? Number(longitude) : null,
        Boolean(is_active)
      ]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Gagal menambah lokasi pickup' });
  }
});

router.put('/pickup-locations/:id', async (req, res) => {
  try {
    const { name, address_detail, operational_hours, maps_link, latitude, longitude, is_active } = req.body;
    const result = await query(
      `UPDATE pickup_locations
       SET name = $1, address_detail = $2, operational_hours = $3, maps_link = $4,
           latitude = $5, longitude = $6, is_active = $7
       WHERE id = $8 RETURNING *`,
      [
        name,
        address_detail,
        operational_hours,
        maps_link,
        latitude != null ? Number(latitude) : null,
        longitude != null ? Number(longitude) : null,
        Boolean(is_active),
        req.params.id
      ]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Gagal memperbarui lokasi pickup' });
  }
});

router.delete('/pickup-locations/:id', async (req, res) => {
  try {
    await query('DELETE FROM pickup_locations WHERE id = $1', [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Gagal menghapus lokasi pickup' });
  }
});

export default router;
