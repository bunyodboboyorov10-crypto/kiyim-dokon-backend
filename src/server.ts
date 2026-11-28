import app from './app';
import { connectDB } from './config/db';
import { ENV } from './config/env';
import { ensureKidsProducts } from './utils/ensureKidsProducts';

const startServer = async () => {
  try {
    // Attempt database connection without crashing the process on network failure
    const isConnected = await connectDB();
    if (isConnected) {
      await ensureKidsProducts().catch((err) =>
        console.error('[Server] Auto-seed kids collection failed:', err)
      );
    } else {
      console.warn('[Server] Starting API server in Standby/Documentation mode. Database will connect automatically once MONGODB_URI is provided.');
    }

    const host = '0.0.0.0';
    const server = app.listen(ENV.PORT, host, () => {
      console.log(`===============================================`);
      console.log(`🚀 STYLESTORE API Server running on port ${ENV.PORT}`);
      console.log(`🌐 Environment: ${ENV.NODE_ENV}`);
      console.log(`📖 Swagger Documentation: http://localhost:${ENV.PORT}/docs`);
      console.log(`⚡ Health Check Endpoint: http://localhost:${ENV.PORT}/api/health`);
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
    console.error('Fatal unexpected error starting server:', error);
  }
};

startServer();
