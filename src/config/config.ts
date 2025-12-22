import dotenv from 'dotenv';
import { Config } from '../types';

dotenv.config();

/**
 * Parse API keys from comma-separated string
 * Format: projectId:apiKey,projectId2:apiKey2
 */
function parseApiKeys(apiKeysString: string): Record<string, string> {
  const keys: Record<string, string> = {};
  if (!apiKeysString) return keys;

  const pairs = apiKeysString.split(',');
  pairs.forEach((pair) => {
    const [projectId, apiKey] = pair.split(':');
    if (projectId && apiKey) {
      keys[projectId.trim()] = apiKey.trim();
    }
  });

  return keys;
}

const config: Config = {
  // Server Configuration
  port: parseInt(process.env.PORT || '8081'),
  nodeEnv: process.env.NODE_ENV || 'development',

  // Storage Configuration
  uploadDir: process.env.UPLOAD_DIR || 'uploads',
  baseUrl: process.env.BASE_URL || 'http://localhost:8081',

  // File Size Limits (in bytes)
  maxImageSize: parseInt(process.env.MAX_IMAGE_SIZE || '10485760'), // 10MB
  maxDocumentSize: parseInt(process.env.MAX_DOCUMENT_SIZE || '20971520'), // 20MB
  maxVideoSize: parseInt(process.env.MAX_VIDEO_SIZE || '524288000'), // 500MB
  maxRequestSize: parseInt(process.env.MAX_REQUEST_SIZE || '500000000'), // 500MB

  // Image Optimization
  imageOptimization: {
    enabled: process.env.IMAGE_OPTIMIZATION_ENABLED === 'true',
    quality: parseInt(process.env.IMAGE_OPTIMIZATION_QUALITY || '85'),
    maxWidth: parseInt(process.env.IMAGE_MAX_WIDTH || '1920'),
    maxHeight: parseInt(process.env.IMAGE_MAX_HEIGHT || '1920'),
  },

  // Security - API Keys
  apiKeys: parseApiKeys(process.env.API_KEYS || ''),

  // Allowed File Types
  allowedTypes: {
    image: (process.env.ALLOWED_IMAGE_TYPES || 'jpg,jpeg,png,webp,gif').split(','),
    document: (process.env.ALLOWED_DOCUMENT_TYPES || 'pdf,doc,docx,xls,xlsx').split(','),
    video: (process.env.ALLOWED_VIDEO_TYPES || 'mp4,avi,mov,mkv').split(','),
  },

  // CORS Configuration
  corsOrigins: process.env.CORS_ORIGINS || '*',

  // Wasabi S3 Configuration
  wasabi: {
    accessKey: process.env.WASABI_ACCESS_KEY || 'R0TR041FP6FI37KT76P8',
    secretKey: process.env.WASABI_SECRET_KEY || 'cCKETIgvzZ6CGRvARmJ7BsqOtrCcWNbTAbgevTwz',
    bucket: process.env.WASABI_BUCKET || 'jivbook-files',
    region: process.env.WASABI_REGION || 'ap-southeast-1',
    // Use region-specific endpoint - required for Wasabi
    // If endpoint is not provided, construct it from region
    endpoint: process.env.WASABI_ENDPOINT || (() => {
      const region = process.env.WASABI_REGION || 'ap-southeast-1';
      return `https://s3.${region}.wasabisys.com`;
    })(),
    usePresignedUrls: process.env.WASABI_USE_PRESIGNED_URLS === 'true', // Default to false for compatibility
  },
};

export default config;

