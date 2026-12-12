import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import publicRoutes from './routes/public.js';
import webhookRoutes from './routes/webhook.js';
import adminRoutes from './routes/admin.js';
import { BRAND_NAME } from '../src/stores/settings.js';

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static('public/uploads'));

app.use('/api', publicRoutes);
app.use('/api', webhookRoutes);
app.use('/api/admin', adminRoutes);

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', brand: `${BRAND_NAME}` });
});

if (!process.env.VERCEL) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`${BRAND_NAME} API listening on http://localhost:${PORT}`);
  });
}

export default app;
