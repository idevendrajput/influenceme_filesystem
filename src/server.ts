import express from 'express';
import * as objectStore from './services/objectStore';
import cors from 'cors';
import morgan from 'morgan';
import path from 'path';
import fs from 'fs';
import config from './config/config';
import { Endpoints } from './types';
import fileRoutes from './routes/fileRoutes';
import { errorHandler } from './middleware/errorHandler';

const app = express();

// Middleware
app.use(morgan('dev'));
app.use(
  cors({
    origin: config.corsOrigins === '*' ? '*' : config.corsOrigins.split(','),
    credentials: true,
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Ensure upload directory exists
// Handle both absolute and relative paths
const uploadDir = path.isAbsolute(config.uploadDir) 
  ? config.uploadDir 
  : path.join(__dirname, '..', config.uploadDir);
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
  console.log(`📁 Created upload directory: ${uploadDir}`);
}

// Serve static files from uploads directory (for direct URL access)
app.use('/uploads', express.static(uploadDir));

// Routes
app.use(Endpoints.START_NODE, fileRoutes);

// Root endpoint
app.get('/', (_req, res) => {
  res.json({
    service: 'File Storage Microservice',
    version: '1.0.0',
    status: 'running',
    endpoints: {
      health: `${Endpoints.START_NODE}${Endpoints.HEALTH}`,
      upload: `${Endpoints.START_NODE}${Endpoints.FILE_UPLOAD}`,
      uploadMultiple: `${Endpoints.START_NODE}${Endpoints.FILE_UPLOAD_MULTIPLE}`,
      download: `${Endpoints.START_NODE}${Endpoints.FILE_DOWNLOAD}/:projectId/:folder/:fileName`,
      delete: `${Endpoints.START_NODE}${Endpoints.FILE_DELETE}`,
      replace: `${Endpoints.START_NODE}${Endpoints.FILE_REPLACE}`,
      list: `${Endpoints.START_NODE}${Endpoints.FILE_LIST}`,
    },
    documentation: 'See README.md for complete documentation',
  });
});

// Error handling middleware (must be last)
app.use(errorHandler);

// Start server
const PORT = config.port;
app.listen(PORT, () => {
  console.log('');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('  📦 FILE STORAGE MICROSERVICE (TypeScript)');
  console.log('═══════════════════════════════════════════════════════════');
  console.log(`  🚀 Server running on: ${config.baseUrl}`);
  console.log(`  📁 Upload directory: ${uploadDir}`);
  console.log(`  ☁️  Storage: ${objectStore.describe()}`);
  console.log(`  🌍 Environment: ${config.nodeEnv}`);
  console.log(`  🔐 API Keys configured: ${Object.keys(config.apiKeys).length}`);
  console.log(
    `  🖼️  Image optimization: ${config.imageOptimization.enabled ? 'ENABLED' : 'DISABLED'}`
  );
  console.log('═══════════════════════════════════════════════════════════');
  console.log('');
  console.log('  Available endpoints:');
  console.log(`    GET    ${Endpoints.START_NODE}${Endpoints.HEALTH}`);
  console.log(`    POST   ${Endpoints.START_NODE}${Endpoints.FILE_UPLOAD}`);
  console.log(`    POST   ${Endpoints.START_NODE}${Endpoints.FILE_UPLOAD_MULTIPLE}`);
  console.log(
    `    GET    ${Endpoints.START_NODE}${Endpoints.FILE_DOWNLOAD}/:projectId/:folder/:fileName`
  );
  console.log(`    DELETE ${Endpoints.START_NODE}${Endpoints.FILE_DELETE}`);
  console.log(`    PUT    ${Endpoints.START_NODE}${Endpoints.FILE_REPLACE}`);
  console.log(`    GET    ${Endpoints.START_NODE}${Endpoints.FILE_LIST}`);
  console.log('');
  console.log('═══════════════════════════════════════════════════════════');
});

export default app;

