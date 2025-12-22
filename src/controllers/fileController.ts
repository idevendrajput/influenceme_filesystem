import { Request, Response, NextFunction } from 'express';
import * as fileStorage from '../services/fileStorage';
import { AuthenticatedRequest } from '../types';
import config from '../config/config';

/**
 * Health check
 */
export async function health(_req: Request, res: Response): Promise<void> {
  res.json({
    status: 'UP',
    service: 'file-storage-service',
    timestamp: Date.now(),
  });
}

/**
 * Upload single file
 */
export async function uploadFile(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { projectId } = req;
    const folder = req.body.folder || 'common';
    const file = req.file;

    if (!projectId) {
      res.status(401).json({
        success: false,
        message: 'Project ID not found in request',
        data: null,
      });
      return;
    }

    if (!file) {
      res.status(400).json({
        success: false,
        message: 'No file provided',
        data: null,
      });
      return;
    }

    const result = await fileStorage.uploadFile(file, projectId, folder);

    res.json({
      success: true,
      message: 'File uploaded successfully',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Upload multiple files
 */
export async function uploadMultipleFiles(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { projectId } = req;
    const folder = req.body.folder || 'common';
    const files = req.files as Express.Multer.File[];

    if (!projectId) {
      res.status(401).json({
        success: false,
        message: 'Project ID not found in request',
        data: null,
      });
      return;
    }

    if (!files || files.length === 0) {
      res.status(400).json({
        success: false,
        message: 'No files provided',
        data: null,
      });
      return;
    }

    const results = await fileStorage.uploadMultipleFiles(files, projectId, folder);

    res.json({
      success: true,
      message: `${results.length} files uploaded successfully`,
      data: results,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Download file (Public - no auth required)
 * Uses presigned URLs for efficiency if enabled, otherwise proxies through service
 */
export async function downloadFile(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { projectId, folder, fileName } = req.params;

    // If presigned URLs are enabled, redirect to S3 directly (more efficient)
    if (config.wasabi.usePresignedUrls) {
      try {
        const presignedUrl = await fileStorage.getPresignedUrl(projectId, folder, fileName);
        res.redirect(presignedUrl);
        return;
      } catch (error) {
        // Fall through to proxy method if presigned URL fails
      }
    }

    // Otherwise, proxy the file through the service
    const { stream, contentType, contentLength } = await fileStorage.getFileStream(
      projectId,
      folder,
      fileName
    );

    // Set headers
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Length', contentLength.toString());
    res.setHeader('Content-Disposition', `inline; filename="${fileName}"`);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');

    // Stream file to response
    stream.pipe(res);
  } catch (error) {
    next(error);
  }
}

/**
 * Delete file
 */
export async function deleteFile(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { projectId } = req;
    const { folder, fileName } = req.query;

    if (!projectId) {
      res.status(401).json({
        success: false,
        message: 'Project ID not found in request',
        data: null,
      });
      return;
    }

    if (!folder || !fileName || typeof folder !== 'string' || typeof fileName !== 'string') {
      res.status(400).json({
        success: false,
        message: 'Missing required parameters: folder and fileName',
        data: null,
      });
      return;
    }

    const deleted = await fileStorage.deleteFile(projectId, folder, fileName);

    res.json({
      success: deleted,
      message: deleted ? 'File deleted successfully' : 'Failed to delete file',
      data: null,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Replace existing file
 */
export async function replaceFile(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { projectId } = req;
    const folder = req.body.folder || 'common';
    const oldFileName = req.body.oldFileName;
    const file = req.file;

    if (!projectId) {
      res.status(401).json({
        success: false,
        message: 'Project ID not found in request',
        data: null,
      });
      return;
    }

    if (!file) {
      res.status(400).json({
        success: false,
        message: 'No file provided',
        data: null,
      });
      return;
    }

    if (!oldFileName) {
      res.status(400).json({
        success: false,
        message: 'Missing required parameter: oldFileName',
        data: null,
      });
      return;
    }

    const result = await fileStorage.replaceFile(file, projectId, folder, oldFileName);

    res.json({
      success: true,
      message: 'File replaced successfully',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * List files in project/folder
 */
export async function listFiles(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { projectId } = req;
    const folder = (req.query.folder as string) || null;

    if (!projectId) {
      res.status(401).json({
        success: false,
        message: 'Project ID not found in request',
        data: null,
      });
      return;
    }

    const result = await fileStorage.listFiles(projectId, folder);

    res.json({
      success: true,
      message: 'Files retrieved successfully',
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

