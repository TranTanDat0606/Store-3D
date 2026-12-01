import path from 'path';
import { existsSync } from 'fs';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';
import { corsOptions } from './config/cors';
import { globalLimiter } from './config/rateLimit';
import { notFoundHandler } from './middleware/notFound';
import { errorHandler } from './middleware/errorHandler';
import authRoutes from './routes/auth';
import productRoutes from './routes/product';
import categoryRoutes from './routes/category';
import orderRoutes from './routes/order';
import paymentRoutes from './routes/payment';
import wishlistRoutes from './routes/wishlist';
import couponRoutes from './routes/coupon';
import reviewRoutes from './routes/review';
import userRoutes from './routes/user';
import statsRoutes from './routes/stats';
import uploadRoutes from './routes/upload';
import attachmentRoutes from './routes/attachment';
import contactRoutes from './routes/contact';
import newsRoutes from './routes/news';
import aiChatRoutes from './routes/ai-chat';
import rewardRoutes from './routes/reward';
import miniGameAdminRoutes from './routes/miniGameAdmin';
import geminiRoutes from './routes/gemini';
import addressRoutes from './routes/address';
import settingsRoutes from './routes/settings';
import debugRoutes from './routes/debug';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );
  app.use(cors(corsOptions));
  app.use(cookieParser());
  app.use(express.json({ limit: '15mb' }));
  app.use(express.urlencoded({ extended: true, limit: '15mb' }));
  app.use(globalLimiter);

  // Legacy uploads (Plan 3 T8): READ-ONLY static mount so DB-referenced
  // `/uploads/*.png` (13 legacy files) return real image bytes (200 + image/*)
  // instead of 404 JSON — Chrome ORB blocks JSON-as-image. New uploads go to
  // Cloudinary (routes/upload.ts stores absolute `secure_url`) → no overlap.
  // Missing folder in prod = plain 404 from express.static (no boot crash).
  // Path resolution mirrors routes/debug.ts cwd fallback (repo root vs server dir).
  const uploadsDir = existsSync(path.resolve(process.cwd(), 'server', 'uploads'))
    ? path.resolve(process.cwd(), 'server', 'uploads')
    : path.resolve(process.cwd(), 'uploads');
  app.use(
    '/uploads',
    express.static(uploadsDir, { index: false, dotfiles: 'deny' })
  );

  // Health check
  app.get('/api/health', (_req, res) => {
    const state = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
    res.status(200).json({
      success: true,
      message: '3D RUBY API',
      data: { status: 'ok', db: state, timestamp: new Date().toISOString() },
    });
  });

  // API routes are mounted here per phase.
  app.use('/api/auth', authRoutes);
  app.use('/api/products', productRoutes);
  app.use('/api/categories', categoryRoutes);
  app.use('/api/orders', orderRoutes);
  app.use('/api/payment', paymentRoutes);
  app.use('/api/wishlist', wishlistRoutes);
  app.use('/api/coupons', couponRoutes);
  app.use('/api/reviews', reviewRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/admin/stats', statsRoutes);
  app.use('/api/upload', uploadRoutes);
  app.use('/api/attachments', attachmentRoutes);
  app.use('/api/contact', contactRoutes);
  app.use('/api/news', newsRoutes);
  app.use('/api/ai-chat', aiChatRoutes);
  app.use('/api/rewards', rewardRoutes);
  app.use('/api/admin/mini-games', miniGameAdminRoutes);
  app.use('/api/gemini', geminiRoutes);
  app.use('/api/addresses', addressRoutes);
  app.use('/api/settings', settingsRoutes);
  app.use('/api/debug', debugRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
