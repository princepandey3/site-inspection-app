import express from 'express';
import cors from 'cors';
import path from 'path';
import authRoutes from './routes/authRoutes.js';
import rfiRoutes from './routes/rfiRoutes.js';
import syncRoutes from './routes/syncRoutes.js';
import auditRoutes from './routes/auditRoutes.js';

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '15mb' }));

  const uploadDir = process.env.UPLOAD_DIR || 'uploads';
  app.use('/uploads', express.static(path.resolve(uploadDir)));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'site-inspection-backend' });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/rfis', rfiRoutes);
  app.use('/api/sync', syncRoutes);
  app.use('/api', auditRoutes);

  return app;
}
