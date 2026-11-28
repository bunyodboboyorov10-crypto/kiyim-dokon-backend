import app from './app';
import { connectDB } from './config/db';
import { ENV } from './config/env';
import { ensureKidsProducts } from './utils/ensureKidsProducts';

const startServer = async () => {
  try {
    await connectDB();
    await ensureKidsProducts().catch((err) => console.error('[Server] Auto-seed kids collection failed:', err));

    const server = app.listen(ENV.PORT, () => {
      console.log(`===============================================`);
      console.log(`🚀 STYLESTORE API Server running on port ${ENV.PORT}`);
      console.log(`🌐 Environment: ${ENV.NODE_ENV}`);
      console.log(`📡 URL: http://localhost:${ENV.PORT}`);
      console.log(`===============================================`);
    });

    const shutdown = () => {
      console.log('\nGracefully shutting down...');
      server.close(() => {
        console.log('HTTP server closed.');
        process.exit(0);
      });
    };

    process.on('SIGTERM', shutdown);
    process.on('SIGINT', shutdown);
  } catch (error) {
    console.error('Fatal error starting server:', error);
    process.exit(1);
  }
};

startServer();
