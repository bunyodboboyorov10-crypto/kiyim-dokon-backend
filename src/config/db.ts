import mongoose from 'mongoose';
import { ENV } from './env';

export const connectDB = async (uri?: string): Promise<void> => {
  try {
    const mongoUri = uri || ENV.MONGO_URI;
    const conn = await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 3000 });
    console.log(`[Database] MongoDB Connected: ${conn.connection.host}/${conn.connection.name}`);
  } catch (error) {
    if (!uri && ENV.NODE_ENV !== 'production') {
      try {
        console.warn('[Database] Local MongoDB unreachable. Launching in-memory fallback for seamless local execution...');
        const { MongoMemoryServer } = await import('mongodb-memory-server');
        const mongod = await MongoMemoryServer.create();
        const memUri = mongod.getUri();
        const conn = await mongoose.connect(memUri);
        console.log(`[Database] Fallback in-memory MongoDB Connected: ${conn.connection.host}/${conn.connection.name}`);
        return;
      } catch (fallbackErr) {
        console.error('[Database] Failed to initialize fallback in-memory MongoDB:', fallbackErr);
      }
    }
    console.error('[Database] MongoDB Connection Error. Please verify MONGO_URI in .env or start MongoDB service:', error);
    throw error;
  }
};

mongoose.connection.on('disconnected', () => {
  console.warn('[Database] MongoDB disconnected.');
});

mongoose.connection.on('error', (err) => {
  console.error('[Database] MongoDB runtime error:', err);
});
