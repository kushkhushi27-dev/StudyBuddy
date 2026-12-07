import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import morgan from 'morgan';
import { createServer } from 'http';
import { Server } from 'socket.io';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

import connectDB from './config/db.js';
import seedAdmin from './utils/seedAdmin.js';
import seedCurriculum from './utils/seedCurriculum.js';
import { startMemoryDB } from './utils/memoryDb.js';
import { errorHandler, notFound } from './middleware/errorMiddleware.js';
import logger from './utils/logger.js';
import { startScraperJobs } from './jobs/scraperJobs.js';
import { startNotificationJobs } from './jobs/notificationJobs.js';

import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import pomodoroRoutes from './routes/pomodoroRoutes.js';
import goalRoutes from './routes/goalRoutes.js';
import journalRoutes from './routes/journalRoutes.js';
import examRoutes from './routes/examRoutes.js';
import noticeRoutes from './routes/noticeRoutes.js';
import markRoutes from './routes/markRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import recommendationRoutes from './routes/recommendationRoutes.js';
import subjectRoutes from './routes/subjectRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import pyqRoutes from './routes/pyqRoutes.js';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const httpServer = createServer(app);
const allowedOrigins = [
  process.env.CLIENT_URL,
  'http://localhost:5173',
  'http://localhost:5174',
].filter(Boolean);

const io = new Server(httpServer, {
  cors: {
    origin: allowedOrigins,
    credentials: true,
  },
});

const initializeDatabase = async () => {
  if (process.env.USE_MEMORY_DB === 'true') {
    logger.info('Starting in-memory MongoDB...');
    await startMemoryDB();
    await connectDB();
    return;
  }

  try {
    await connectDB();
  } catch (error) {
    const isLocalMongo =
      process.env.NODE_ENV !== 'production' &&
      (process.env.MONGO_URI || '').includes('localhost');

    if (isLocalMongo) {
      logger.warn('Configured local MongoDB is not reachable. Falling back to in-memory MongoDB...');
      // If a project-root .mongodb directory exists, try to reuse it so the
      // user's existing data is preserved. The data may be from a newer mongod
      // version, so we attempt 8.2 first and fall back to a fresh temp dir if
      // the binary is incompatible or cannot be downloaded.
      const localDbPath = path.resolve(__dirname, '../.mongodb');
      if (fs.existsSync(localDbPath)) {
        process.env.MONGOMS_DB_PATH = localDbPath;
        process.env.MONGOMS_VERSION = '8.2.6';
      }
      await startMemoryDB();
      await connectDB();
    } else {
      throw error;
    }
  }
};

app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan('dev'));

app.use((req, res, next) => {
  req.io = io;
  next();
});

app.get('/api/health', async (req, res) => {
  try {
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.db.admin().ping();
    }
    res.json({ status: 'ok', message: 'StudyBuddy API is running 🧸', db: true });
  } catch (error) {
    res.status(503).json({ status: 'starting', message: 'Database is not ready yet', db: false });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/pomodoro', pomodoroRoutes);
app.use('/api/goals', goalRoutes);
app.use('/api/journal', journalRoutes);
app.use('/api/exams', examRoutes);
app.use('/api/notices', noticeRoutes);
app.use('/api/marks', markRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/recommendations', recommendationRoutes);
app.use('/api/subjects', subjectRoutes);
app.use('/api/curriculum', subjectRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/pyq', pyqRoutes);

app.use('/api', notFound);

if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, '../frontend/dist')));
  app.get('*', (req, res) => {
    res.sendFile(path.resolve(__dirname, '../frontend/dist', 'index.html'));
  });
} else {
  app.use(notFound);
}

app.use(errorHandler);

io.on('connection', (socket) => {
  logger.info(`User connected: ${socket.id}`);
  socket.on('disconnect', () => {
    logger.info(`User disconnected: ${socket.id}`);
  });
});

const PORT = process.env.PORT || 5000;

const startServer = () => {
  httpServer.listen(PORT, () => {
    logger.info(`StudyBuddy server running on port ${PORT}`);
    startScraperJobs();
    startNotificationJobs();
  });
};

if (process.env.NODE_ENV !== 'test') {
  (async () => {
    try {
      await initializeDatabase();
      await seedAdmin();
      await seedCurriculum();
      startServer();
    } catch (error) {
      logger.error('Fatal error during database startup:', error);
      process.exit(1);
    }
  })();
}

export { app, io, startServer };
