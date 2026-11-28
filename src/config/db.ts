import mongoose from 'mongoose';
import { ENV } from './env';

let isConnecting = false;
let reconnectInterval: NodeJS.Timeout | null = null;

export const connectDB = async (uri?: string): Promise<boolean> => {
  const mongoUri = (uri || ENV.MONGO_URI || '').trim();
  const isLocalhost = mongoUri.includes('localhost') || mongoUri.includes('127.0.0.1');

  try {
    isConnecting = true;
    const conn = await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 10000,
    });
    console.log(`[Database] ✅ MongoDB Connected: ${conn.connection.host}/${conn.connection.name}`);
    isConnecting = false;
    if (reconnectInterval) {
      clearInterval(reconnectInterval);
      reconnectInterval = null;
    }
    return true;
  } catch (error: any) {
    isConnecting = false;
    console.error(`[Database] ⚠️ MongoDB Connection Error (${error.name}): ${error.message}`);

    if (isLocalhost) {
      console.warn('=============================================================================');
      console.warn('ℹ️ [Cloud / Render Notice]: Localhost MongoDB (localhost:27017) is not available.');
      console.warn('ℹ️ To connect a live database on Render / Cloud hosting:');
      console.warn('ℹ️ 1. Create a free cluster at https://cloud.mongodb.com');
      console.warn('ℹ️ 2. Add MONGODB_URI in Render Dashboard -> Environment Variables');
      console.warn('ℹ️ Server will now start in Standby / Docs mode and auto-reconnect once URI is set.');
      console.warn('=============================================================================');
    }

    // Try in-memory fallback if available (useful for local offline testing)
    if (ENV.NODE_ENV !== 'production') {
      try {
        console.warn('[Database] Launching in-memory fallback database for seamless local execution...');
        const { MongoMemoryServer } = await import('mongodb-memory-server');
        const mongod = await MongoMemoryServer.create();
        const memUri = mongod.getUri();
        const conn = await mongoose.connect(memUri);
        console.log(`[Database] ✅ Fallback in-memory MongoDB Connected: ${conn.connection.host}/${conn.connection.name}`);
        return true;
      } catch (fallbackErr) {
        console.warn('[Database] In-memory fallback not available.');
      }
    }

    // Start auto-reconnect polling every 15 seconds so server connects automatically when URI is provided
    startAutoReconnect(mongoUri);
    return false;
  }
};

const startAutoReconnect = (uri: string) => {
  if (reconnectInterval) return;
  reconnectInterval = setInterval(async () => {
    if (mongoose.connection.readyState === 1 || isConnecting) {
      if (mongoose.connection.readyState === 1 && reconnectInterval) {
        clearInterval(reconnectInterval);
        reconnectInterval = null;
      }
      return;
    }

    const currentUri = (ENV.MONGO_URI || uri || '').trim();
    // Skip retrying localhost on cloud production if not configured
    if ((ENV.NODE_ENV === 'production' || process.env.RENDER) && (currentUri.includes('localhost') || currentUri.includes('127.0.0.1'))) {
      return;
    }

    try {
      console.log('[Database] Retrying MongoDB connection in background...');
      await mongoose.connect(currentUri, { serverSelectionTimeoutMS: 5000 });
      console.log('[Database] ✅ MongoDB successfully connected in background!');
      if (reconnectInterval) {
        clearInterval(reconnectInterval);
        reconnectInterval = null;
      }
    } catch {
      // Quiet retry on next tick
    }
  }, 15000);
};

mongoose.connection.on('disconnected', () => {
  console.warn('[Database] MongoDB disconnected.');
});

mongoose.connection.on('error', (err) => {
  console.error('[Database] MongoDB runtime error:', err);
});
