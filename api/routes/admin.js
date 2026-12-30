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

async function deleteOldSupabaseFile(fileUrl) {
  if (!supabase || !fileUrl || typeof fileUrl !== 'string') return;
  const marker = '/storage/v1/object/public/products/';
  const idx = fileUrl.indexOf(marker);
  if (idx === -1) return;

  const fileName = decodeURIComponent(fileUrl.slice(idx + marker.length));
  if (fileName) {
    const { error } = await supabase.storage.from('products').remove([fileName]);
    if (error) {
      console.error('Gagal menghapus file lama di Supabase:', error.message);
    }
  }
}

// POST /api/admin/login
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

// POST /api/admin/upload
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

    const uploadDir = path.resolve(process.cwd(), 'public', 'uploads');
    await fs.mkdir(uploadDir, { recursive: true });
    await fs.writeFile(path.join(uploadDir, fileName), req.file.buffer);
    return res.json({ publicUrl: `/uploads/${fileName}` });
  } catch (err) {
    console.error('POST /api/admin/upload error:', err);
    res.status(500).json({ error: 'Gagal mengunggah gambar' });
  }
});

function getTomorrowWIB() {
  const now = new Date();
  const wibDateStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(now);
  const [y, m, d] = wibDateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
}

// GET /api/admin/summary
router.get('/summary', async (req, res) => {
  try {
    const rawDate = (req.query.date || '').toString().trim();
    const selectedDate = rawDate || getTomorrowWIB();
    const isAll = selectedDate === 'all';

    const revenueRes = await query(`
      SELECT
        COALESCE(SUM(CASE WHEN payment_method = 'MIDTRANS' AND payment_status = 'PAID' THEN total_amount ELSE 0 END), 0)::int AS online_revenue,
        COALESCE(SUM(CASE WHEN payment_method = 'CASH' AND payment_status = 'PAID' THEN total_amount ELSE 0 END), 0)::int AS cash_revenue
      FROM orders
    `);

    const dateClause = isAll ? '' : 'AND o.scheduled_date = $1';
    const params = isAll ? [] : [selectedDate];

    const itemsRes = await query(
      `SELECT o.order_code, o.customer_name, oi.product_name, oi.bundle_label, oi.quantity
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE (o.order_status = 'READY' OR (o.order_status = 'PENDING_CONFIRMATION' AND o.payment_status = 'UNPAID_CASH'))
         ${dateClause}
       ORDER BY o.created_at ASC, oi.product_name ASC`,
      params
    );

    const retailMap = new Map();
    const bundleMap = new Map();
    const grandMap = new Map();
    let totalPouches = 0;

    for (const row of itemsRes.rows) {
      const qty = Number(row.quantity);
      totalPouches += qty;
      grandMap.set(row.product_name, (grandMap.get(row.product_name) || 0) + qty);

      if (!row.bundle_label) {
        retailMap.set(row.product_name, (retailMap.get(row.product_name) || 0) + qty);
      } else {
        const key = `${row.order_code}::${row.bundle_label}`;
        if (!bundleMap.has(key)) {
          bundleMap.set(key, {
            order_code: row.order_code,
            customer_name: row.customer_name,
            bundle_name: row.bundle_label,
            box_count: 1,
            items: []
          });
        }
        const entry = bundleMap.get(key);
        const existingVar = entry.items.find((i) => i.variant_name === row.product_name);
        if (existingVar) existingVar.qty += qty;
        else entry.items.push({ variant_name: row.product_name, qty });
      }
    }

    const retail_items = [...retailMap.entries()]
      .map(([variant_name, total_qty]) => ({ variant_name, total_qty }))
      .sort((a, b) => b.total_qty - a.total_qty);

    const bundle_boxes = [...bundleMap.values()];

    const grand_total_by_variant = [...grandMap.entries()]
      .map(([variant_name, total_qty]) => ({ variant_name, total_qty }))
      .sort((a, b) => b.total_qty - a.total_qty);

    res.json({
      selected_date: selectedDate,
      online_revenue: revenueRes.rows[0].online_revenue,
      cash_revenue: revenueRes.rows[0].cash_revenue,
      retail_items,
      bundle_boxes,
      grand_total_by_variant,
      total_pouches: totalPouches,
      total_boxes: bundle_boxes.length
    });
  } catch (err) {
    console.error('GET /api/admin/summary error:', err);
    res.status(500).json({ error: 'Gagal memuat ringkasan' });
  }
});

// GET /api/admin/recap-monthly?month=YYYY-MM&status=...&payment_method=...&delivery_method=...
router.get('/recap-monthly', async (req, res) => {
  try {
    const now = new Date();
    const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const month = (req.query.month || defaultMonth).toString().trim();
    const status = (req.query.status || 'ALL').toString().trim();
    const paymentMethod = (req.query.payment_method || 'ALL').toString().trim();
    const deliveryMethod = (req.query.delivery_method || 'ALL').toString().trim();

    const conditions = [`TO_CHAR(o.created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM') = $1`];
    const params = [month];

    if (status !== 'ALL') {
      params.push(status);
      conditions.push(`o.order_status = $${params.length}`);
    }
    if (paymentMethod !== 'ALL') {
      params.push(paymentMethod);
      conditions.push(`o.payment_method = $${params.length}`);
    }
    if (deliveryMethod !== 'ALL') {
      params.push(deliveryMethod);
      conditions.push(`o.delivery_method = $${params.length}`);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    const ordersRes = await query(
      `SELECT o.id, o.order_code, o.customer_name, o.payment_method, o.payment_status,
              o.delivery_method, o.total_amount, o.order_status, o.scheduled_date, o.created_at
       FROM orders o
       ${whereClause}
       ORDER BY o.created_at DESC`,
      params
    );

    const orderIds = ordersRes.rows.map((o) => o.id);
    let totalPouches = 0;
    let totalBoxes = 0;

    if (orderIds.length > 0) {
      const itemsRes = await query(
        `SELECT order_id, bundle_label, quantity
         FROM order_items
         WHERE order_id = ANY($1::uuid[])`,
        [orderIds]
      );
      const boxKeys = new Set();
      for (const it of itemsRes.rows) {
        totalPouches += Number(it.quantity || 0);
        if (it.bundle_label) {
          boxKeys.add(`${it.order_id}::${it.bundle_label}`);
        }
      }
      totalBoxes = boxKeys.size;
    }

    const totalRevenue = ordersRes.rows
      .filter((o) => o.payment_status === 'PAID')
      .reduce((acc, o) => acc + Number(o.total_amount || 0), 0);

    res.json({
      month,
      total_revenue: totalRevenue,
      total_orders: ordersRes.rows.length,
      total_pouches: totalPouches,
      total_boxes: totalBoxes,
      transactions: ordersRes.rows
    });
  } catch (err) {
    console.error('GET /api/admin/recap-monthly error:', err);
    res.status(500).json({ error: 'Gagal memuat rekap bulanan' });
  }
});

// GET /api/admin/bi-analytics?month=YYYY-MM&target_revenue=5000000
router.get('/bi-analytics', async (req, res) => {
  try {
    const now = new Date();
    const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const month = (req.query.month || defaultMonth).toString().trim();
    const targetRevenue = Math.max(0, Number(req.query.target_revenue || 5000000));

    const allMonthOrdersRes = await query(
      `SELECT id, order_code, customer_name, delivery_method, payment_method,
              payment_status, order_status, total_amount,
              TO_CHAR(created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD') AS day_str
       FROM orders
       WHERE TO_CHAR(created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM') = $1
       ORDER BY created_at ASC`,
      [month]
    );

    const allMonthOrders = allMonthOrdersRes.rows;
    const validOrders = allMonthOrders.filter(
      (o) =>
        o.payment_status === 'PAID' ||
        o.order_status === 'READY' ||
        o.order_status === 'COMPLETED'
    );

    const totalTransactions = validOrders.length;
    const totalRevenue = validOrders.reduce((acc, o) => acc + Number(o.total_amount || 0), 0);
    const completedCount = allMonthOrders.filter((o) => o.order_status === 'COMPLETED').length;
    const completionRate =
      allMonthOrders.length > 0 ? Math.round((completedCount / allMonthOrders.length) * 100) : 0;

    const trendMap = new Map();
    for (const o of validOrders) {
      if (!trendMap.has(o.day_str)) {
        trendMap.set(o.day_str, { date: o.day_str, revenue: 0, transactions: 0 });
      }
      const entry = trendMap.get(o.day_str);
      entry.revenue += Number(o.total_amount || 0);
      entry.transactions += 1;
    }
    const timeTrend = [...trendMap.values()].sort((a, b) => a.date.localeCompare(b.date));

    const paymentDist = { QRIS: 0, CASH: 0 };
    const deliveryDist = { PICKUP: 0, DELIVERY: 0 };
    for (const o of validOrders) {
      if (o.payment_method === 'CASH') paymentDist.CASH += 1;
      else paymentDist.QRIS += 1;
      if (o.delivery_method === 'DELIVERY') deliveryDist.DELIVERY += 1;
      else deliveryDist.PICKUP += 1;
    }

    const validIds = validOrders.map((o) => o.id);
    const retailPouch = { units: 0, revenue: 0 };
    const bundleBox = { units: 0, revenue: 0 };
    const productStats = new Map();
    const basketByOrder = new Map();

    if (validIds.length > 0) {
      const itemsRes = await query(
        `SELECT order_id, product_name, bundle_label, quantity, price_each
         FROM order_items
         WHERE order_id = ANY($1::uuid[])`,
        [validIds]
      );

      const seenBoxes = new Set();
      for (const it of itemsRes.rows) {
        const qty = Number(it.quantity || 0);
        const rev = qty * Number(it.price_each || 0);

        if (it.bundle_label) {
          bundleBox.revenue += rev;
          const boxKey = `${it.order_id}::${it.bundle_label}`;
          if (!seenBoxes.has(boxKey)) {
            seenBoxes.add(boxKey);
            bundleBox.units += 1;
          }
        } else {
          retailPouch.units += qty;
          retailPouch.revenue += rev;
        }

        const label = it.bundle_label ? `${it.product_name} (${it.bundle_label})` : it.product_name;
        if (!productStats.has(label)) {
          productStats.set(label, { name: label, qty_sold: 0, revenue: 0 });
        }
        const ps = productStats.get(label);
        ps.qty_sold += qty;
        ps.revenue += rev;

        if (!basketByOrder.has(it.order_id)) basketByOrder.set(it.order_id, new Set());
        basketByOrder.get(it.order_id).add(it.product_name);
      }
    }

    const topProducts = [...productStats.values()]
      .sort((a, b) => b.qty_sold - a.qty_sold)
      .slice(0, 5);

    const custMap = new Map();
    for (const o of validOrders) {
      const key = (o.customer_name || 'Tamu').trim().toLowerCase();
      if (!custMap.has(key)) custMap.set(key, { freq: 0, spend: 0 });
      const c = custMap.get(key);
      c.freq += 1;
      c.spend += Number(o.total_amount || 0);
    }
    const segmentation = { loyal: 0, potential: 0, new_customer: 0 };
    for (const c of custMap.values()) {
      if (c.freq >= 3 || c.spend >= 300000) segmentation.loyal += 1;
      else if (c.freq === 2 || c.spend >= 100000) segmentation.potential += 1;
      else segmentation.new_customer += 1;
    }

    const [yr, mo] = month.split('-').map(Number);
    const daysInMonth = yr && mo ? new Date(yr, mo, 0).getDate() : 30;
    const activeDays = Math.max(1, timeTrend.length);
    const dailyMovingAvg = Math.round(totalRevenue / activeDays);
    const projectedMonthEndRevenue = dailyMovingAvg * daysInMonth;

    const pairCounts = new Map();
    for (const prodSet of basketByOrder.values()) {
      const arr = [...prodSet].sort();
      for (let i = 0; i < arr.length; i++) {
        for (let j = i + 1; j < arr.length; j++) {
          const pair = `${arr[i]} + ${arr[j]}`;
          pairCounts.set(pair, (pairCounts.get(pair) || 0) + 1);
        }
      }
    }
    const marketBasket = [...pairCounts.entries()]
      .map(([pair, count]) => ({ pair, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    const aov = totalTransactions > 0 ? Math.round(totalRevenue / totalTransactions) : 0;
    const achievementPct =
      targetRevenue > 0 ? Math.min(999, Math.round((totalRevenue / targetRevenue) * 100)) : 0;

    // 8. Agregasi Harian & Bulanan (PAID atau COMPLETED sepanjang waktu untuk K-Means & Forecasting)
    const allValidRes = await query(
      `SELECT total_amount,
              TO_CHAR(created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD') AS day_label,
              TO_CHAR(created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM') AS month_label
       FROM orders
       WHERE payment_status = 'PAID' OR order_status = 'COMPLETED'
       ORDER BY created_at ASC`
    );

    const dailyMap = new Map();
    const monthlyMap = new Map();
    for (const row of allValidRes.rows) {
      const amt = Number(row.total_amount || 0);
      if (!dailyMap.has(row.day_label)) dailyMap.set(row.day_label, { label: row.day_label, orders: 0, revenue: 0 });
      const dEntry = dailyMap.get(row.day_label);
      dEntry.orders += 1;
      dEntry.revenue += amt;

      if (!monthlyMap.has(row.month_label)) monthlyMap.set(row.month_label, { label: row.month_label, orders: 0, revenue: 0 });
      const mEntry = monthlyMap.get(row.month_label);
      mEntry.orders += 1;
      mEntry.revenue += amt;
    }

    const daily = [...dailyMap.values()].sort((a, b) => a.label.localeCompare(b.label));
    const monthly = [...monthlyMap.values()].sort((a, b) => a.label.localeCompare(b.label));

    // K-Means Clustering (k=3) pada data harian (min-max normalized orders & revenue)
    let clustering = {
      Sepi: { days: 0, avg_orders: 0, avg_revenue: 0 },
      Normal: { days: 0, avg_orders: 0, avg_revenue: 0 },
      Ramai: { days: 0, avg_orders: 0, avg_revenue: 0 },
      recommendation: 'Data transaksi masih terbatas (< 3 hari). Kumpulkan lebih banyak transaksi untuk rekomendasi stok otomatis.'
    };

    if (daily.length >= 3) {
      const minO = Math.min(...daily.map((d) => d.orders));
      const maxO = Math.max(...daily.map((d) => d.orders));
      const minR = Math.min(...daily.map((d) => d.revenue));
      const maxR = Math.max(...daily.map((d) => d.revenue));
      const norm = (val, min, max) => (max === min ? 0.5 : (val - min) / (max - min));

      const points = daily.map((d) => ({
        ...d,
        nx: norm(d.orders, minO, maxO),
        ny: norm(d.revenue, minR, maxR)
      }));

      const sortedByRev = [...points].sort((a, b) => a.revenue - b.revenue);
      let centroids = [
        { nx: sortedByRev[0].nx, ny: sortedByRev[0].ny },
        { nx: sortedByRev[Math.floor(sortedByRev.length / 2)].nx, ny: sortedByRev[Math.floor(sortedByRev.length / 2)].ny },
        { nx: sortedByRev[sortedByRev.length - 1].nx, ny: sortedByRev[sortedByRev.length - 1].ny }
      ];

      let assignments = new Array(points.length).fill(0);
      for (let iter = 0; iter < 15; iter++) {
        for (let i = 0; i < points.length; i++) {
          let bestC = 0;
          let bestDist = Infinity;
          for (let c = 0; c < 3; c++) {
            const dist = (points[i].nx - centroids[c].nx) ** 2 + (points[i].ny - centroids[c].ny) ** 2;
            if (dist < bestDist) {
              bestDist = dist;
              bestC = c;
            }
          }
          assignments[i] = bestC;
        }
        for (let c = 0; c < 3; c++) {
          const members = points.filter((_, idx) => assignments[idx] === c);
          if (members.length > 0) {
            centroids[c] = {
              nx: members.reduce((s, m) => s + m.nx, 0) / members.length,
              ny: members.reduce((s, m) => s + m.ny, 0) / members.length
            };
          }
        }
      }

      const clusterGroups = [0, 1, 2].map((c) => {
        const members = points.filter((_, idx) => assignments[idx] === c);
        const avgRev = members.length > 0 ? members.reduce((s, m) => s + m.revenue, 0) / members.length : 0;
        const avgOrd = members.length > 0 ? members.reduce((s, m) => s + m.orders, 0) / members.length : 0;
        return { days: members.length, avg_orders: Math.round(avgOrd * 10) / 10, avg_revenue: Math.round(avgRev) };
      });
      clusterGroups.sort((a, b) => a.avg_revenue - b.avg_revenue);

      clustering = {
        Sepi: clusterGroups[0],
        Normal: clusterGroups[1],
        Ramai: clusterGroups[2],
        recommendation: `Terdapat ${clusterGroups[2].days} hari kategori Ramai (rata-rata ${clusterGroups[2].avg_orders} pesanan/hari); disarankan menambah stok bahan & kemasan dari pemasok 1–2 hari sebelum pola hari ramai.`
      };
    }

    // Linear Regression Forecasting (nilai minimum 0)
    function linearRegressionPredict(values, stepsAhead) {
      const n = values.length;
      if (n === 0) return new Array(stepsAhead).fill(0);
      if (n === 1) return new Array(stepsAhead).fill(Math.max(0, Math.round(values[0])));
      let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
      for (let i = 0; i < n; i++) {
        sumX += i;
        sumY += values[i];
        sumXY += i * values[i];
        sumXX += i * i;
      }
      const denom = n * sumXX - sumX * sumX;
      const slope = denom === 0 ? 0 : (n * sumXY - sumX * sumY) / denom;
      const intercept = (sumY - slope * sumX) / n;
      const preds = [];
      for (let s = 0; s < stepsAhead; s++) {
        preds.push(Math.max(0, Math.round(intercept + slope * (n + s))));
      }
      return preds;
    }

    const dailyPreds = linearRegressionPredict(daily.map((d) => d.orders), 7);
    const lastDayStr = daily.length > 0 ? daily[daily.length - 1].label : new Date().toISOString().slice(0, 10);
    const [ly, lm, ld] = lastDayStr.split('-').map(Number);
    const dailyOrdersNext7Days = dailyPreds.map((orders, idx) => ({
      label: new Date(Date.UTC(ly, lm - 1, ld + idx + 1)).toISOString().slice(0, 10),
      orders
    }));

    const monthlyPreds = linearRegressionPredict(monthly.map((m) => m.revenue), 3);
    const lastMonthStr = monthly.length > 0 ? monthly[monthly.length - 1].label : month;
    const [my, mm] = lastMonthStr.split('-').map(Number);
    const monthlyRevenueNext3Months = monthlyPreds.map((revenue, idx) => {
      const d = new Date(Date.UTC(my, mm - 1 + idx + 1, 1));
      return {
        label: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`,
        revenue
      };
    });

    res.json({
      month,
      total_transactions: totalTransactions,
      total_revenue: totalRevenue,
      time_trend: timeTrend,
      daily,
      monthly,
      clustering,
      forecasting: {
        dailyOrdersNext7Days,
        monthlyRevenueNext3Months
      },
      category_comparison: {
        retail_pouch: retailPouch,
        bundle_box: bundleBox,
        payment_method: paymentDist,
        delivery_method: deliveryDist
      },
      top_products: topProducts,
      data_mining: {
        customer_segmentation: segmentation,
        projection: {
          daily_moving_avg: dailyMovingAvg,
          projected_month_end_revenue: projectedMonthEndRevenue,
          active_days: activeDays,
          days_in_month: daysInMonth
        },
        market_basket: marketBasket
      },
      kpi: {
        target_revenue: targetRevenue,
        current_revenue: totalRevenue,
        achievement_percentage: achievementPct,
        average_order_value: aov,
        completion_rate: completionRate
      }
    });
  } catch (err) {
    console.error('GET /api/admin/bi-analytics error:', err);
    res.status(500).json({ error: 'Gagal memuat analitik BI' });
  }
});

// GET /api/admin/orders
router.get('/orders', async (_req, res) => {
  try {
    const ordersRes = await query(
      `SELECT id, order_code, customer_name, customer_wa, delivery_method,
              pickup_location_name, address, delivery_lat, delivery_lng,
              scheduled_date, scheduled_note,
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

// PATCH /api/admin/orders/:id/approve-cash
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

// CRUD Products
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

    const oldRes = await query(
      'SELECT image_url, story_image_url FROM products WHERE id = $1',
      [req.params.id]
    );
    const oldProduct = oldRes.rows[0];

    const newImageUrl = image_url || null;
    const newStoryImageUrl = story_image_url || null;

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
        newImageUrl,
        newStoryImageUrl,
        story_text || null,
        Boolean(is_featured_story),
        Boolean(is_active),
        req.params.id
      ]
    );

    if (oldProduct) {
      if (oldProduct.image_url && oldProduct.image_url !== newImageUrl) {
        await deleteOldSupabaseFile(oldProduct.image_url);
      }
      if (oldProduct.story_image_url && oldProduct.story_image_url !== newStoryImageUrl) {
        await deleteOldSupabaseFile(oldProduct.story_image_url);
      }
    }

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
    const oldRes = await query(
      'SELECT image_url, story_image_url FROM products WHERE id = $1',
      [req.params.id]
    );
    const oldProduct = oldRes.rows[0];

    await query('DELETE FROM products WHERE id = $1', [req.params.id]);

    if (oldProduct) {
      await deleteOldSupabaseFile(oldProduct.image_url);
      await deleteOldSupabaseFile(oldProduct.story_image_url);
    }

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
    const {
      name,
      description = '',
      required_qty,
      bundle_price,
      allowed_product_ids = [],
      is_active = true
    } = req.body;

    const cleanAllowedIds = Array.isArray(allowed_product_ids)
      ? allowed_product_ids.map((id) => String(id).trim()).filter(Boolean)
      : [];

    const result = await query(
      `INSERT INTO bundles (name, description, required_qty, bundle_price, allowed_product_ids, is_active)
       VALUES ($1,$2,$3,$4,$5::text[],$6) RETURNING *`,
      [name, description, Number(required_qty), Number(bundle_price), cleanAllowedIds, Boolean(is_active)]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('POST /api/admin/bundles error:', err);
    res.status(500).json({ error: 'Gagal menambah paket' });
  }
});

router.put('/bundles/:id', async (req, res) => {
  try {
    const {
      name,
      description,
      required_qty,
      bundle_price,
      allowed_product_ids = [],
      is_active
    } = req.body;

    const cleanAllowedIds = Array.isArray(allowed_product_ids)
      ? allowed_product_ids.map((id) => String(id).trim()).filter(Boolean)
      : [];

    const result = await query(
      `UPDATE bundles
       SET name = $1, description = $2, required_qty = $3, bundle_price = $4,
           allowed_product_ids = $5::text[], is_active = $6
       WHERE id = $7 RETURNING *`,
      [
        name,
        description,
        Number(required_qty),
        Number(bundle_price),
        cleanAllowedIds,
        Boolean(is_active),
        req.params.id
      ]
    );
    res.json(result.rows[0]);
  } catch (err) {
    console.error('PUT /api/admin/bundles/:id error:', err);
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
      auto_schedule_enabled,
      po_open_time,
      po_close_time,
      time_slots,
      cutoff_hour,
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
       SET admin_wa = $1, is_po_open = $2, auto_schedule_enabled = $3, po_open_time = $4,
           po_close_time = $5, time_slots = $6::jsonb, cutoff_hour = $7,
           po_schedule_text = $8, pickup_schedule_text = $9, marquee_text = $10,
           origin_lat = $11, origin_lng = $12, base_delivery_fee = $13,
           free_radius_km = $14, price_per_km = $15, max_delivery_km = $16,
           free_shipping_bundle = $17, updated_at = NOW()
       WHERE id = 1 RETURNING *`,
      [
        admin_wa,
        Boolean(is_po_open),
        Boolean(auto_schedule_enabled ?? true),
        po_open_time || '08:00',
        po_close_time || '20:00',
        JSON.stringify(Array.isArray(time_slots) ? time_slots : ['Pagi (09.00–12.00)', 'Siang (13.00–17.00)', 'Malam (18.00–20.00)']),
        Number(cutoff_hour ?? 20),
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

// Manajemen Akun Admin (admin_users)
router.get('/users', async (_req, res) => {
  try {
    const result = await query(
      'SELECT id, username, full_name, role, created_at FROM admin_users ORDER BY created_at ASC'
    );
    res.json({ users: result.rows });
  } catch (err) {
    res.status(500).json({ error: 'Gagal memuat daftar akun admin' });
  }
});

router.post('/users', async (req, res) => {
  try {
    const { username, full_name, role = 'ADMIN', password } = req.body;
    const cleanUsername = (username || '').trim();
    const cleanName = (full_name || '').trim();

    if (!cleanUsername || !cleanName) {
      return res.status(400).json({ error: 'Username dan nama lengkap wajib diisi' });
    }
    if (!password || String(password).length < 6) {
      return res.status(400).json({ error: 'Password minimal 6 karakter' });
    }

    const exists = await query('SELECT id FROM admin_users WHERE username = $1', [cleanUsername]);
    if (exists.rows.length > 0) {
      return res.status(409).json({ error: 'Username sudah digunakan' });
    }

    const passwordHash = await bcrypt.hash(String(password), 10);
    const result = await query(
      `INSERT INTO admin_users (username, password_hash, full_name, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, username, full_name, role, created_at`,
      [cleanUsername, passwordHash, cleanName, (role || 'ADMIN').trim().toUpperCase()]
    );
    res.status(201).json({ user: result.rows[0] });
  } catch (err) {
    console.error('POST /api/admin/users error:', err);
    res.status(500).json({ error: 'Gagal membuat akun admin' });
  }
});

router.patch('/users/:id/reset-password', async (req, res) => {
  try {
    const { password } = req.body;
    if (!password || String(password).length < 6) {
      return res.status(400).json({ error: 'Password baru minimal 6 karakter' });
    }
    const passwordHash = await bcrypt.hash(String(password), 10);
    const result = await query(
      'UPDATE admin_users SET password_hash = $1 WHERE id = $2 RETURNING id, username',
      [passwordHash, req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Akun admin tidak ditemukan' });
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('PATCH /api/admin/users/:id/reset-password error:', err);
    res.status(500).json({ error: 'Gagal mereset password' });
  }
});

router.delete('/users/:id', async (req, res) => {
  try {
    if (String(req.admin?.id) === String(req.params.id)) {
      return res.status(400).json({ error: 'Tidak dapat menghapus akun yang sedang login' });
    }
    const countRes = await query('SELECT COUNT(*)::int AS total FROM admin_users');
    if ((countRes.rows[0]?.total || 0) <= 1) {
      return res.status(400).json({ error: 'Minimal harus tersisa 1 akun admin' });
    }
    const result = await query('DELETE FROM admin_users WHERE id = $1 RETURNING id', [req.params.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Akun admin tidak ditemukan' });
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/admin/users/:id error:', err);
    res.status(500).json({ error: 'Gagal menghapus akun admin' });
  }
});

export default router;