import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import path from 'path';
import fs from 'fs';
import swaggerUi from 'swagger-ui-express';
import { ENV } from './config/env';
import apiRoutes from './routes';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler';

const app: Application = express();

// Security HTTP headers (CSP disabled for Swagger UI rendering)
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  })
);

// Cross-Origin Resource Sharing
app.use(
  cors({
    origin: ENV.CORS_ORIGIN === '*' ? true : ENV.CORS_ORIGIN.split(','),
    credentials: true,
  })
);

// Logging
if (ENV.NODE_ENV !== 'test') {
  app.use(morgan(ENV.NODE_ENV === 'development' ? 'dev' : 'combined'));
}

// Body parsers
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Serve local uploaded files statically
const uploadsDir = path.resolve(process.cwd(), 'uploads');
app.use('/uploads', express.static(uploadsDir));

// Swagger OpenAPI 3.0 Documentation Setup
const loadSwaggerSpec = () => {
  const possiblePaths = [
    path.resolve(process.cwd(), 'swagger/swagger.js'),
    path.resolve(process.cwd(), 'backend/swagger/swagger.js'),
    path.resolve(__dirname, '../../swagger/swagger.js'),
    path.resolve(__dirname, '../swagger/swagger.js'),
  ];
  for (const p of possiblePaths) {
    try {
      if (fs.existsSync(p)) {
        return require(p);
      }
    } catch {
      // Continue search
    }
  }
  return null;
};

const swaggerDocument = loadSwaggerSpec();

if (swaggerDocument) {
  // Raw OpenAPI 3.0 JSON specification for external Swagger sync & Postman import
  app.get(['/api-docs.json', '/docs.json', '/swagger.json'], (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.json(swaggerDocument);
  });

  const swaggerOptions = {
    customSiteTitle: 'STYLESTORE API Documentation (OpenAPI 3.0)',
    customCss: '.swagger-ui .topbar { display: none }',
  };

  // Interactive Swagger UI served at /docs, /api-docs, /swagger, and /api/docs
  app.use(['/docs', '/api-docs', '/swagger', '/api/docs'], swaggerUi.serve, swaggerUi.setup(swaggerDocument, swaggerOptions));
}

// API Root Router
app.use('/api', apiRoutes);

// Root Welcome Route
app.get('/', (req, res) => {
  res.json({
    message: 'Welcome to STYLESTORE Multi-Branch Fashion E-commerce & Retail API',
    version: '1.0.0',
    documentation: '/docs',
    alternateDocs: '/api-docs',
    openApiSpec: '/docs.json',
    health: '/api/health',
  });
});

// 404 & Centralized Error Handlers
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
