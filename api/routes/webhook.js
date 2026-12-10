import { Router } from 'express';
import crypto from 'node:crypto';
import { withTransaction } from '../lib/db.js';

const router = Router();

// POST /api/midtrans-webhook (Full PO, tanpa pengurangan stok)
router.post('/midtrans-webhook', async (req, res) => {
  try {
    const {
      order_id,
      status_code,
      gross_amount,
      signature_key,
      transaction_status,
      fraud_status
    } = req.body;

    const serverKey = process.env.MIDTRANS_SERVER_KEY || '';
    const expectedSig = crypto
      .createHash('sha512')
      .update(`${order_id}${status_code}${gross_amount}${serverKey}`)
      .digest('hex');

    if (signature_key !== expectedSig) {
      return res.status(403).json({ error: 'Invalid signature' });
    }

    await withTransaction(async (client) => {
      const orderRes = await client.query(
        'SELECT id, payment_status FROM orders WHERE order_code = $1 FOR UPDATE',
        [order_id]
      );
      if (orderRes.rows.length === 0) return;

      const order = orderRes.rows[0];
      const isSuccess =
        transaction_status === 'settlement' ||
        (transaction_status === 'capture' && fraud_status === 'accept');

      if (isSuccess && order.payment_status !== 'PAID') {
        await client.query(
          `UPDATE orders SET payment_status = 'PAID', order_status = 'READY' WHERE id = $1`,
          [order.id]
        );
      } else if (transaction_status === 'expire') {
        await client.query(
          `UPDATE orders SET payment_status = 'EXPIRED', order_status = 'CANCELLED' WHERE id = $1`,
          [order.id]
        );
      } else if (['cancel', 'deny'].includes(transaction_status)) {
        await client.query(
          `UPDATE orders SET payment_status = 'FAILED', order_status = 'CANCELLED' WHERE id = $1`,
          [order.id]
        );
      }
    });

    res.status(200).json({ ok: true });
  } catch (err) {
    console.error('POST /api/midtrans-webhook error:', err);
    res.status(500).json({ error: 'Webhook error' });
  }
});

export default router;
