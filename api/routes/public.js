import { Router } from 'express';
import crypto from 'node:crypto';
import { query, withTransaction } from '../lib/db.js';
import { coreApi } from '../lib/midtrans.js';

const router = Router();

function calcHaversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const straightKm = 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return straightKm * 1.3;
}

function generateOrderCode() {
  const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  const randPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `NB-${datePart}-${randPart}`;
}

function getMinScheduledDateWIB(cutoffHour = 20) {
  const now = new Date();
  const wibHour = Number(
    new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Jakarta', hour: '2-digit', hour12: false }).format(now)
  );
  const wibDateStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(now);
  const [y, m, d] = wibDateStr.split('-').map(Number);
  const offsetDays = wibHour >= Number(cutoffHour) ? 2 : 1;
  const target = new Date(Date.UTC(y, m - 1, d + offsetDays));
  return target.toISOString().slice(0, 10);
}

function isPoCurrentlyOpen(settings) {
  if (!settings) return { open: true };
  if (!settings.is_po_open) {
    return { open: false, message: 'PO sedang tutup sementara. Nantikan batch berikutnya.' };
  }
  if (settings.auto_schedule_enabled) {
    const nowHHmm = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Jakarta',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(new Date());
    const openTime = settings.po_open_time || '08:00';
    const closeTime = settings.po_close_time || '20:00';
    if (nowHHmm < openTime || nowHHmm >= closeTime) {
      return {
        open: false,
        message: `PO sedang tutup otomatis. Buka kembali pukul ${openTime} WIB (operasional ${openTime}–${closeTime} WIB).`
      };
    }
  }
  return { open: true };
}

// GET /api/catalog (Produk, Paket, Settings, & Lokasi Pickup)
router.get('/catalog', async (_req, res) => {
  try {
    const [productsRes, bundlesRes, settingsRes, pickupRes] = await Promise.all([
      query(
        'SELECT id, name, description, weight_info, price, image_url, story_image_url, story_text, is_featured_story, is_active FROM products WHERE is_active = TRUE ORDER BY created_at ASC'
      ),
      query(
        'SELECT id, name, description, required_qty, bundle_price, allowed_product_ids FROM bundles WHERE is_active = TRUE ORDER BY created_at ASC'
      ),
      query('SELECT * FROM store_settings WHERE id = 1'),
      query(
        'SELECT id, name, address_detail, operational_hours, maps_link, latitude, longitude FROM pickup_locations WHERE is_active = TRUE ORDER BY created_at ASC'
      )
    ]);
    res.json({
      products: productsRes.rows,
      bundles: bundlesRes.rows,
      settings: settingsRes.rows[0] || null,
      pickup_locations: pickupRes.rows
    });
  } catch (err) {
    console.error('GET /api/catalog error:', err);
    res.status(500).json({ error: 'Gagal memuat katalog' });
  }
});

// POST /api/orders (Full PO, tanpa validasi stok)
router.post('/orders', async (req, res) => {
  try {
    const {
      customer_name,
      customer_wa,
      delivery_method,
      pickup_location_name,
      address,
      delivery_lat,
      delivery_lng,
      scheduled_date,
      scheduled_note,
      payment_method,
      payment_channel = 'QRIS',
      payment_bank = 'bri',
      items = [],
      bundles = []
    } = req.body;

    const settingsRes = await query('SELECT * FROM store_settings WHERE id = 1');
    const settings = settingsRes.rows[0];
    const poCheck = isPoCurrentlyOpen(settings);
    if (!poCheck.open) {
      return res.status(400).json({ error: poCheck.message });
    }

    const minDate = getMinScheduledDateWIB(settings?.cutoff_hour ?? 20);
    if (!scheduled_date || scheduled_date < minDate) {
      return res.status(400).json({
        error: `Tanggal ambil/antar minimal ${minDate} (mengikuti batas jam pemesanan harian)`
      });
    }

    if (!customer_name || !customer_wa) {
      return res.status(400).json({ error: 'Nama dan nomor WhatsApp wajib diisi' });
    }
    if (!['PICKUP', 'DELIVERY'].includes(delivery_method)) {
      return res.status(400).json({ error: 'Metode penerimaan tidak valid' });
    }
    if (delivery_method === 'DELIVERY' && (!address || !address.trim())) {
      return res.status(400).json({ error: 'Alamat pengiriman wajib diisi untuk Delivery' });
    }
    if (!['MIDTRANS', 'CASH'].includes(payment_method)) {
      return res.status(400).json({ error: 'Metode pembayaran tidak valid' });
    }
    if (items.length === 0 && bundles.length === 0) {
      return res.status(400).json({ error: 'Keranjang belanja kosong' });
    }

    const result = await withTransaction(async (client) => {
      const orderItemRows = [];
      let subtotal = 0;
      let totalPouchQty = 0;

      if (items.length > 0) {
        const productIds = [...new Set(items.map((i) => i.product_id))];
        const prodRes = await client.query(
          'SELECT id, name, price, is_active FROM products WHERE id = ANY($1::uuid[])',
          [productIds]
        );
        const prodMap = new Map(prodRes.rows.map((p) => [p.id, p]));

        for (const item of items) {
          const prod = prodMap.get(item.product_id);
          const qty = Number(item.quantity);
          if (!prod || !prod.is_active || qty <= 0) {
            throw { status: 400, message: 'Produk tidak tersedia untuk PO saat ini' };
          }
          totalPouchQty += qty;
          subtotal += prod.price * qty;
          orderItemRows.push({
            product_id: prod.id,
            product_name: prod.name,
            bundle_label: null,
            quantity: qty,
            price_each: prod.price
          });
        }
      }

      if (bundles.length > 0) {
        const bundleIds = [...new Set(bundles.map((b) => b.bundle_id))];
        const bundleRes = await client.query(
          'SELECT id, name, required_qty, bundle_price, allowed_product_ids, is_active FROM bundles WHERE id = ANY($1::uuid[])',
          [bundleIds]
        );
        const bundleMap = new Map(bundleRes.rows.map((b) => [b.id, b]));

        const allChoiceProductIds = [
          ...new Set(bundles.flatMap((b) => (b.choices || []).map((c) => c.product_id)))
        ];
        const choiceProdRes = await client.query(
          'SELECT id, name, is_active FROM products WHERE id = ANY($1::uuid[])',
          [allChoiceProductIds]
        );
        const choiceProdMap = new Map(choiceProdRes.rows.map((p) => [p.id, p]));

        for (const b of bundles) {
          const bundleDef = bundleMap.get(b.bundle_id);
          if (!bundleDef || !bundleDef.is_active) {
            throw { status: 400, message: 'Paket PO tidak valid atau tidak aktif' };
          }
          const choices = b.choices || [];
          const choiceSum = choices.reduce((acc, c) => acc + Number(c.quantity || 0), 0);
          if (choiceSum !== bundleDef.required_qty) {
            throw {
              status: 400,
              message: `Paket ${bundleDef.name} harus berisi tepat ${bundleDef.required_qty} pouch`
            };
          }

          const allowedIds = Array.isArray(bundleDef.allowed_product_ids)
            ? bundleDef.allowed_product_ids.map(String)
            : [];

          subtotal += bundleDef.bundle_price;
          totalPouchQty += choiceSum;

          const priceEach = Math.round(bundleDef.bundle_price / bundleDef.required_qty);
          for (const c of choices) {
            const qty = Number(c.quantity);
            if (qty <= 0) continue;
            const prod = choiceProdMap.get(c.product_id);
            if (!prod || !prod.is_active) {
              throw { status: 400, message: 'Varian dalam paket tidak tersedia untuk PO' };
            }
            if (allowedIds.length > 0 && !allowedIds.includes(String(prod.id))) {
              throw {
                status: 400,
                message: `Varian ${prod.name} tidak termasuk dalam pilihan ${bundleDef.name}`
              };
            }
            orderItemRows.push({
              product_id: prod.id,
              product_name: prod.name,
              bundle_label: bundleDef.name,
              quantity: qty,
              price_each: priceEach
            });
          }
        }
      }

      if (payment_method === 'CASH') {
        if (bundles.length > 0 || totalPouchQty > 5) {
          throw {
            status: 400,
            message: 'Pembayaran tunai hanya untuk pesanan eceran maksimal 5 pouch tanpa Paket PO Kardus'
          };
        }
      }

      let shippingCost = 0;
      if (delivery_method === 'DELIVERY') {
        if (delivery_lat != null && delivery_lng != null && settings) {
          const distKm = calcHaversineKm(
            Number(settings.origin_lat ?? -7.5666),
            Number(settings.origin_lng ?? 110.8167),
            Number(delivery_lat),
            Number(delivery_lng)
          );
          const maxKm = Number(settings.max_delivery_km ?? 15.0);
          if (distKm > maxKm) {
            throw {
              status: 400,
              message: `Jarak pengiriman (${distKm.toFixed(1)} km) melebihi batas maksimal ${maxKm} km`
            };
          }
          if (bundles.length > 0 && settings.free_shipping_bundle) {
            shippingCost = 0;
          } else {
            const baseFee = Number(settings.base_delivery_fee ?? 3000);
            const freeRadius = Number(settings.free_radius_km ?? 2.0);
            const perKm = Number(settings.price_per_km ?? 2000);
            const extraKm = Math.max(0, Math.ceil(distKm - freeRadius));
            shippingCost = baseFee + extraKm * perKm;
          }
        } else {
          shippingCost = Number(settings?.base_delivery_fee ?? 3000);
        }
      }

      const totalAmount = subtotal + shippingCost;
      const orderCode = generateOrderCode();
      const storedAddress = delivery_method === 'PICKUP' ? null : address.trim();

      const paymentStatus = payment_method === 'CASH' ? 'UNPAID_CASH' : 'PENDING';
      const orderStatus = payment_method === 'CASH' ? 'PENDING_CONFIRMATION' : 'WAITING_PAYMENT';

      const orderInsert = await client.query(
        `INSERT INTO orders (
          order_code, customer_name, customer_wa, delivery_method,
          pickup_location_name, address, delivery_lat, delivery_lng,
          scheduled_date, scheduled_note,
          shipping_cost, delivery_fee, total_amount, payment_method,
          payment_status, order_status
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
        RETURNING id, order_code, total_amount, payment_method, payment_status, order_status`,
        [
          orderCode,
          customer_name.trim(),
          customer_wa.trim(),
          delivery_method,
          delivery_method === 'PICKUP' ? pickup_location_name || null : null,
          storedAddress,
          delivery_method === 'DELIVERY' && delivery_lat != null ? Number(delivery_lat) : null,
          delivery_method === 'DELIVERY' && delivery_lng != null ? Number(delivery_lng) : null,
          scheduled_date,
          scheduled_note ? scheduled_note.trim() : null,
          shippingCost,
          shippingCost,
          totalAmount,
          payment_method,
          paymentStatus,
          orderStatus
        ]
      );

      const order = orderInsert.rows[0];

      for (const item of orderItemRows) {
        await client.query(
          `INSERT INTO order_items (order_id, product_id, product_name, bundle_label, quantity, price_each)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [order.id, item.product_id, item.product_name, item.bundle_label, item.quantity, item.price_each]
        );
      }

      let paymentChannel = payment_method === 'CASH' ? 'CASH' : payment_channel;
      let paymentQrUrl = null;
      let paymentVaNumber = null;
      let paymentBankUsed = null;
      let paymentExpiresAt = null;

      if (payment_method === 'MIDTRANS') {
        const txDetails = {
          order_id: order.order_code,
          gross_amount: order.total_amount
        };
        const custDetails = {
          first_name: customer_name.trim(),
          phone: customer_wa.trim()
        };

        if (payment_channel === 'VA') {
          const bank = (payment_bank || 'bri').toLowerCase();
          paymentBankUsed = bank.toUpperCase();
          let chargePayload;

          if (bank === 'permata') {
            chargePayload = {
              payment_type: 'permata',
              transaction_details: txDetails,
              customer_details: custDetails
            };
          } else if (bank === 'mandiri') {
            chargePayload = {
              payment_type: 'echannel',
              echannel: { bill_info1: 'Pembayaran:', bill_info2: order.order_code },
              transaction_details: txDetails,
              customer_details: custDetails
            };
          } else {
            chargePayload = {
              payment_type: 'bank_transfer',
              bank_transfer: { bank },
              transaction_details: txDetails,
              customer_details: custDetails
            };
          }

          const chargeRes = await coreApi.charge(chargePayload);
          if (chargeRes.va_numbers?.[0]?.va_number) {
            paymentVaNumber = chargeRes.va_numbers[0].va_number;
          } else if (chargeRes.permata_va_number) {
            paymentVaNumber = chargeRes.permata_va_number;
          } else if (chargeRes.bill_key) {
            paymentVaNumber = `${chargeRes.bill_key} (Kode: ${chargeRes.biller_code})`;
          }
          paymentExpiresAt = chargeRes.expiry_time || null;
        } else {
          paymentChannel = 'QRIS';
          const chargeRes = await coreApi.charge({
            payment_type: 'qris',
            transaction_details: txDetails,
            customer_details: custDetails
          });
          const qrAction = (chargeRes.actions || []).find((a) => a.name === 'generate-qr-code');
          paymentQrUrl = qrAction?.url || null;
          paymentExpiresAt = chargeRes.expiry_time || null;
        }

        await client.query(
          `UPDATE orders
           SET payment_channel = $1, payment_qr_url = $2, payment_va_number = $3,
               payment_bank = $4, payment_expires_at = $5
           WHERE id = $6`,
          [paymentChannel, paymentQrUrl, paymentVaNumber, paymentBankUsed, paymentExpiresAt, order.id]
        );
      } else {
        await client.query(`UPDATE orders SET payment_channel = 'CASH' WHERE id = $1`, [order.id]);
      }

      return {
        order_code: order.order_code,
        total_amount: order.total_amount,
        payment_method: order.payment_method,
        payment_channel: paymentChannel
      };
    });

    res.status(201).json(result);
  } catch (err) {
    if (err.status) {
      return res.status(err.status).json({ error: err.message });
    }
    console.error('POST /api/orders error:', err);
    res.status(500).json({ error: 'Gagal membuat pesanan' });
  }
});

// GET /api/geocode?q=... (Photon Location-Biased + Fallback Nominatim Indonesia)
router.get('/geocode', async (req, res) => {
  try {
    const q = (req.query.q || '').toString().trim();
    if (q.length < 3) return res.json([]);

    const settingsRes = await query('SELECT origin_lat, origin_lng FROM store_settings WHERE id = 1');
    const originLat = Number(settingsRes.rows[0]?.origin_lat ?? -7.5666);
    const originLng = Number(settingsRes.rows[0]?.origin_lng ?? 110.8167);

    // 1. Coba Photon API dengan location bias toko
    try {
      const photonUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&lat=${originLat}&lon=${originLng}&limit=6`;
      const pRes = await fetch(photonUrl, {
        headers: { 'User-Agent': 'BrownisCintaWebApp/1.0', Accept: 'application/json' }
      });
      if (pRes.ok) {
        const pData = await pRes.json();
        const features = pData.features || [];
        if (features.length > 0) {
          const mapped = features.map((f, idx) => {
            const props = f.properties || {};
            const coords = f.geometry?.coordinates || [0, 0];
            const parts = [props.name, props.street, props.district || props.locality, props.city, props.state]
              .filter(Boolean);
            return {
              place_id: props.osm_id || `photon-${idx}`,
              lat: coords[1],
              lon: coords[0],
              display_name: parts.join(', ') || q
            };
          });
          return res.json(mapped);
        }
      }
    } catch {
      // Lanjut fallback ke Nominatim
    }

    // 2. Fallback ke Nominatim Indonesia
    const nomUrl = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=id&limit=5&q=${encodeURIComponent(q)}`;
    const response = await fetch(nomUrl, {
      headers: {
        'User-Agent': 'BrownisCintaWebApp/1.0',
        Accept: 'application/json'
      }
    });
    if (!response.ok) return res.status(502).json({ error: 'Gagal menghubungi layanan peta' });
    const data = await response.json();
    res.json(data);
  } catch (err) {
    console.error('GET /api/geocode error:', err);
    res.status(500).json({ error: 'Gagal mencari alamat' });
  }
});

// GET /api/reverse-geocode?lat=...&lon=...
router.get('/reverse-geocode', async (req, res) => {
  try {
    const { lat, lon } = req.query;
    if (!lat || !lon) return res.status(400).json({ error: 'Koordinat wajib diisi' });
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`;
    const response = await fetch(url, {
      headers: { 'User-Agent': 'BrownisCintaWebApp/1.0', Accept: 'application/json' }
    });
    if (!response.ok) return res.json({ display_name: '' });
    const data = await response.json();
    res.json({ display_name: data.display_name || '' });
  } catch {
    res.json({ display_name: '' });
  }
});

// GET /api/tickets/:orderCode
router.get('/tickets/:orderCode', async (req, res) => {
  try {
    const { orderCode } = req.params;
    const orderRes = await query(
      `SELECT id, order_code, customer_name, delivery_method, pickup_location_name,
              scheduled_date, scheduled_note, shipping_cost,
              total_amount, payment_method, payment_channel, payment_qr_url, payment_va_number,
              payment_bank, payment_expires_at, payment_status, order_status, created_at
       FROM orders WHERE order_code = $1`,
      [orderCode]
    );

    if (orderRes.rows.length === 0) {
      return res.status(404).json({ error: 'Tiket pesanan tidak ditemukan' });
    }

    const order = orderRes.rows[0];

    // Sinkronisasi status langsung ke Midtrans CoreApi jika masih PENDING
    if (order.payment_method === 'MIDTRANS' && order.payment_status === 'PENDING') {
      try {
        const statusRes = await coreApi.transaction.status(orderCode);
        const txStatus = statusRes.transaction_status;
        const fraudStatus = statusRes.fraud_status;

        if (txStatus === 'settlement' || (txStatus === 'capture' && fraudStatus === 'accept')) {
          await query(
            `UPDATE orders SET payment_status = 'PAID', order_status = 'READY' WHERE id = $1`,
            [order.id]
          );
          order.payment_status = 'PAID';
          order.order_status = 'READY';
        } else if (txStatus === 'expire') {
          await query(
            `UPDATE orders SET payment_status = 'EXPIRED', order_status = 'CANCELLED' WHERE id = $1`,
            [order.id]
          );
          order.payment_status = 'EXPIRED';
          order.order_status = 'CANCELLED';
        } else if (['cancel', 'deny'].includes(txStatus)) {
          await query(
            `UPDATE orders SET payment_status = 'FAILED', order_status = 'CANCELLED' WHERE id = $1`,
            [order.id]
          );
          order.payment_status = 'FAILED';
          order.order_status = 'CANCELLED';
        }
      } catch {
        // Abaikan jika transaksi belum ada di Midtrans atau jaringan bermasalah
      }
    }

    const [itemsRes, settingsRes] = await Promise.all([
      query(
        'SELECT product_name, bundle_label, quantity, price_each FROM order_items WHERE order_id = $1',
        [order.id]
      ),
      query('SELECT admin_wa FROM store_settings WHERE id = 1')
    ]);

    res.json({
      ...order,
      admin_wa: settingsRes.rows[0]?.admin_wa || '',
      items: itemsRes.rows
    });
  } catch (err) {
    console.error('GET /api/tickets/:orderCode error:', err);
    res.status(500).json({ error: 'Gagal memuat tiket pesanan' });
  }
});

// PATCH /api/tickets/:orderCode/cancel
router.patch('/tickets/:orderCode/cancel', async (req, res) => {
  try {
    const { orderCode } = req.params;
    const orderRes = await query(
      'SELECT id, payment_method, payment_status, order_status FROM orders WHERE order_code = $1',
      [orderCode]
    );
    if (orderRes.rows.length === 0) {
      return res.status(404).json({ error: 'Pesanan tidak ditemukan' });
    }
    const order = orderRes.rows[0];
    if (!['PENDING', 'UNPAID_CASH'].includes(order.payment_status)) {
      return res.status(400).json({ error: 'Pesanan ini tidak dapat dibatalkan lagi' });
    }

    if (order.payment_method === 'MIDTRANS') {
      try {
        await coreApi.transaction.cancel(orderCode);
      } catch {
        // Abaikan jika transaksi belum tercatat di Midtrans
      }
    }

    const updated = await query(
      `UPDATE orders
       SET payment_status = 'FAILED', order_status = 'CANCELLED'
       WHERE id = $1
       RETURNING order_code, payment_status, order_status`,
      [order.id]
    );

    res.json(updated.rows[0]);
  } catch (err) {
    console.error('PATCH /api/tickets/:orderCode/cancel error:', err);
    res.status(500).json({ error: 'Gagal membatalkan pesanan' });
  }
});

export default router;
