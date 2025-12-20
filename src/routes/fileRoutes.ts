import { Router } from 'express';
import multer from 'multer';
import config from '../config/config';
import { Endpoints } from '../types';
import { validateApiKey } from '../middleware/auth';
import * as fileController from '../controllers/fileController';

const router = Router();

// Configure multer for memory storage
const storage = multer.memoryStorage();
const upload = multer({
  storage: storage,
  limits: {
    fileSize: config.maxRequestSize,
  },
});

/**
 * Health check (no auth required)
 */
router.get(Endpoints.HEALTH, fileController.health);

/**
 * Upload single file (requires auth)
 */
router.post(
  Endpoints.FILE_UPLOAD,
  validateApiKey,
  upload.single('file'),
  fileController.uploadFile
);

/**
 * Upload multiple files (requires auth)
 */
router.post(
  Endpoints.FILE_UPLOAD_MULTIPLE,
  validateApiKey,
  upload.array('files'),
  fileController.uploadMultipleFiles
);

/**
 * Download file (public - no auth required)
 * URL: /api/file/:projectId/:folderPath/:fileName
 * Note: Using regex to match folders with slashes (e.g., posts/videos)
 * The route pattern matches: /api/file/:projectId/:folderPath/:fileName
 * where folderPath can contain slashes
 */
router.get(
  new RegExp(`^${Endpoints.FILE_DOWNLOAD}/([^/]+)/(.+)/([^/]+)$`),
  fileController.downloadFile
);

/**
 * Delete file (requires auth)
 */
router.delete(Endpoints.FILE_DELETE, validateApiKey, fileController.deleteFile);

/**
 * Replace file (requires auth)
 */
router.put(
  Endpoints.FILE_REPLACE,
  validateApiKey,
  upload.single('file'),
  fileController.replaceFile
);

/**
 * List files (requires auth)
 */
router.get(Endpoints.FILE_LIST, validateApiKey, fileController.listFiles);

export default router;

