import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import publicRoutes from './routes/public.js';
import webhookRoutes from './routes/webhook.js';
import adminRoutes from './routes/admin.js';


dotenv.config();

const app = express();
const BRAND_NAME = process.env.VITE_BRAND_NAME || 'KING ROYAL';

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
