import { Request, Response, NextFunction } from 'express';
import path from 'path';
import * as fs from 'fs';
import * as objectStore from '../services/objectStore';
import * as fileStorage from '../services/fileStorage';
import { MimeTypes, AuthenticatedRequest, Endpoints } from '../types';
import { FileNotFoundException } from '../middleware/errorHandler';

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
 */
export async function downloadFile(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Extract parameters from regex match groups
    // Route pattern: /api/file/:projectId/:folderPath/:fileName
    // Regex groups: [0]=full match, [1]=projectId, [2]=folderPath, [3]=fileName
    const match = req.url.match(new RegExp(`^${Endpoints.FILE_DOWNLOAD}/([^/]+)/(.+)/([^/]+)$`));
    
    if (!match) {
      throw new FileNotFoundException('Invalid file path format');
    }
    
    const projectId = match[1];
    const folder = match[2];
    const fileName = match[3];

    const filePath = fileStorage.getFilePath(projectId, folder, fileName);

    // Object storage: files live in R2 — send the client to the public URL.
    // (Files still on local disk from before the switch keep being served below.)
    if (objectStore.enabled && !fs.existsSync(filePath)) {
      res.redirect(301, objectStore.publicUrlFor(objectStore.keyFor(projectId, folder, fileName)));
      return;
    }

    // Check if file exists
    if (!fs.existsSync(filePath)) {
      throw new FileNotFoundException(`File not found: ${projectId}/${folder}/${fileName}`);
    }

    // Get file stats
    const stats = fs.statSync(filePath);
    const fileSize = stats.size;

    // Get file extension and mime type
    // Handle cases like "mp.4" -> extract "4" and check if it's a known video extension
    let extension = fileName.split('.').pop()?.toLowerCase() || '';
    
    // Special handling for unusual extensions like "mp.4" -> should be treated as "mp4"
    if (extension === '4' && fileName.toLowerCase().includes('mp')) {
      extension = 'mp4';
    }
    
    const mimeType = MimeTypes[extension] || 'application/octet-stream';
    const isVideo = mimeType.startsWith('video/');

    // Set headers
    res.setHeader('Content-Type', mimeType);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Content-Length', fileSize);

    // For videos, use inline disposition and support range requests for streaming
    if (isVideo) {
      res.setHeader('Content-Disposition', `inline; filename="${fileName}"`);
      
      // Handle Range requests for video streaming (required for HTML5 video players)
      const range = req.headers.range;
      if (range) {
        const parts = range.replace(/bytes=/, '').split('-');
        const start = parseInt(parts[0], 10);
        const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
        const chunksize = (end - start) + 1;
        const file = fs.createReadStream(filePath, { start, end });
        
        res.status(206); // Partial Content
        res.setHeader('Content-Range', `bytes ${start}-${end}/${fileSize}`);
        res.setHeader('Content-Length', chunksize);
        
        file.pipe(res);
        return;
      }
    } else {
      res.setHeader('Content-Disposition', `inline; filename="${fileName}"`);
    }

    // Send file (for non-range requests or non-videos)
    res.sendFile(path.resolve(filePath));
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
