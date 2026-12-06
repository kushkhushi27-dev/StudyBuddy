import { MongoMemoryServer } from 'mongodb-memory-server';
import fs from 'fs';
import path from 'path';
import os from 'os';
import logger from './logger.js';

let mongod = null;

const cleanupLockFiles = (dbPath) => {
  const lockFiles = ['mongod.lock', 'WiredTiger.lock'];
  for (const file of lockFiles) {
    const fullPath = path.join(dbPath, file);
    try {
      if (fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
        logger.info(`Removed stale ${file}`);
      }
    } catch (error) {
      logger.warn(`Could not remove ${file}: ${error.message}`);
    }
  }
};

const createMemoryServer = async (dbPath, binaryVersion) => {
  if (dbPath) {
    fs.mkdirSync(dbPath, { recursive: true });
    cleanupLockFiles(dbPath);
  }

  const binaryConfig = {
    downloadDir: process.env.MONGOMS_DOWNLOAD_DIR,
  };
  if (binaryVersion) {
    binaryConfig.version = binaryVersion;
  }

  return MongoMemoryServer.create({
    instance: {
      dbName: 'studybuddy',
      dbPath,
      storageEngine: 'wiredTiger',
    },
    binary: binaryConfig,
  });
};

export const startMemoryDB = async (options = {}) => {
  if (mongod) return mongod.getUri();

  const preferredDbPath = options.dbPath || process.env.MONGOMS_DB_PATH;
  const preferredVersion = options.version || process.env.MONGOMS_VERSION;

  try {
    mongod = await createMemoryServer(preferredDbPath, preferredVersion);
  } catch (error) {
    const hasPreferredDbPath = !!preferredDbPath;
    const isVersionMismatch =
      error.message?.includes('featureCompatibilityVersion') ||
      error.message?.includes('UnexpectedCloseError') ||
      error.message?.includes('version');

    if (hasPreferredDbPath) {
      if (isVersionMismatch) {
        logger.warn(
          `In-memory MongoDB data at ${preferredDbPath} is incompatible with binary version ${preferredVersion || 'default'}: ${error.message}. Trying a fresh temporary data directory.`
        );
      } else {
        logger.warn(
          `Failed to start in-memory MongoDB with dbPath ${preferredDbPath}: ${error.message}. Trying a fresh temporary data directory.`
        );
      }
      const fallbackDbPath = path.join(os.tmpdir(), `studybuddy-mongodb-${Date.now()}`);
      mongod = await createMemoryServer(fallbackDbPath, null);
    } else {
      throw error;
    }
  }

  const uri = mongod.getUri();
  process.env.MONGO_URI = uri;
  logger.info(`In-memory MongoDB started at ${uri}`);
  return uri;
};

export const stopMemoryDB = async () => {
  if (mongod) {
    await mongod.stop();
    mongod = null;
    logger.info('In-memory MongoDB stopped');
  }
};

export default startMemoryDB;
