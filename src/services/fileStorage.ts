import { promises as fs } from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import config from '../config/config';
import { MimeTypes, FileType, FileUploadResponse, FileListResponse, FileInfo } from '../types';
import * as fileValidation from './fileValidation';
import * as imageOptimization from './imageOptimization';
import * as objectStore from './objectStore';
import { FileNotFoundException, FileStorageError } from '../middleware/errorHandler';

/**
 * Ensure directory exists
 */
async function ensureDirectory(dirPath: string): Promise<void> {
  try {
    await fs.access(dirPath);
  } catch (error) {
    await fs.mkdir(dirPath, { recursive: true });
  }
}

/** Extension-based MIME first (multer misdetects some videos), then multer's. */
function mimeOf(extension: string, file: Express.Multer.File): string {
  return MimeTypes[extension] || file.mimetype || 'application/octet-stream';
}

/** Public URLs for a stored file: the CDN/R2 URL when object storage is on. */
export function urlsFor(projectId: string, folder: string, fileName: string): { downloadUrl: string; directUrl: string } {
  if (objectStore.enabled) {
    const u = objectStore.publicUrlFor(objectStore.keyFor(projectId, folder, fileName));
    return { downloadUrl: u, directUrl: u };
  }
  return {
    downloadUrl: `${config.baseUrl}/api/file/${projectId}/${folder}/${fileName}`,
    directUrl: `${config.baseUrl}/uploads/${projectId}/${folder}/${fileName}`,
  };
}

/**
 * Upload a single file
 */
export async function uploadFile(
  file: Express.Multer.File,
  projectId: string,
  folder: string = 'common'
): Promise<FileUploadResponse> {
  // Validate file
  fileValidation.validateFile(file);

  // Generate unique file ID
  const fileId = uuidv4();
  let extension = fileValidation.getFileExtension(file.originalname);
  
  // Fix unusual extensions like "mp.4" -> "mp4"
  if (extension === '4' && file.originalname.toLowerCase().includes('mp')) {
    extension = 'mp4';
  }
  
  const fileName = `${fileId}.${extension}`;
  const fileType = fileValidation.determineFileType(extension);

  // Resolve upload directory relative to project root (same as server.ts)
  // __dirname in compiled code is dist/services, so we go up 2 levels
  const uploadDir = path.join(__dirname, '..', '..', config.uploadDir);
  
  // Create project and folder directories
  const projectDir = path.join(uploadDir, projectId);
  const folderDir = path.join(projectDir, folder);

  if (!objectStore.enabled) await ensureDirectory(folderDir);

  // Target file path
  const filePath = path.join(folderDir, fileName);

  let optimized = false;
  let finalSize = file.size;
  let fileBuffer = file.buffer;

  try {
    // Optimize images before saving
    if (fileType === FileType.IMAGE && fileValidation.isImage(extension)) {
      const optimizedBuffer = await imageOptimization.optimizeImage(file.buffer, extension);
      fileBuffer = optimizedBuffer;
      finalSize = optimizedBuffer.length;
      optimized = file.size > optimizedBuffer.length;
    }

    if (objectStore.enabled) {
      await objectStore.put(objectStore.keyFor(projectId, folder, fileName), fileBuffer, mimeOf(extension, file));
    } else {
      await fs.writeFile(filePath, fileBuffer);
    }
  } catch (error: any) {
    throw new FileStorageError(`Failed to store file: ${error.message}`);
  }

  const { downloadUrl, directUrl } = urlsFor(projectId, folder, fileName);
  const mimeType = mimeOf(extension, file);

  return {
    fileId,
    url: downloadUrl,
    directUrl,
    fileName,
    originalFileName: file.originalname,
    fileSize: finalSize,
    mimeType,
    fileType,
    projectId,
    folder,
    uploadedAt: new Date().toISOString(),
    optimized,
  };
}

/**
 * Upload multiple files
 */
export async function uploadMultipleFiles(
  files: Express.Multer.File[],
  projectId: string,
  folder: string = 'common'
): Promise<FileUploadResponse[]> {
  const uploadPromises = files.map((file) => uploadFile(file, projectId, folder));
  return Promise.all(uploadPromises);
}

/**
 * Get file path
 */
export function getFilePath(projectId: string, folder: string, fileName: string): string {
  // Resolve upload directory relative to project root
  // __dirname in compiled code is dist/services, so we go up 2 levels to get to project root
  // Then join with uploadDir (uploads) - same as server.ts does
  const uploadDir = path.join(__dirname, '..', '..', config.uploadDir);
  return path.join(uploadDir, projectId, folder, fileName);
}

/**
 * Check if file exists
 */
export async function fileExists(
  projectId: string,
  folder: string,
  fileName: string
): Promise<boolean> {
  if (objectStore.enabled) return objectStore.exists(objectStore.keyFor(projectId, folder, fileName));
  const filePath = getFilePath(projectId, folder, fileName);
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

/**
 * Delete a file
 */
export async function deleteFile(
  projectId: string,
  folder: string,
  fileName: string
): Promise<boolean> {
  if (objectStore.enabled) {
    const key = objectStore.keyFor(projectId, folder, fileName);
    if (!(await objectStore.exists(key))) {
      throw new FileNotFoundException(`File not found: ${projectId}/${folder}/${fileName}`);
    }
    try {
      await objectStore.remove(key);
      return true;
    } catch (error: any) {
      throw new FileStorageError(`Failed to delete file: ${error.message}`);
    }
  }

  const filePath = getFilePath(projectId, folder, fileName);

  try {
    await fs.access(filePath);
    await fs.unlink(filePath);
    return true;
  } catch (error: any) {
    if (error.code === 'ENOENT') {
      throw new FileNotFoundException(`File not found: ${projectId}/${folder}/${fileName}`);
    }
    throw new FileStorageError(`Failed to delete file: ${error.message}`);
  }
}

/**
 * Replace existing file
 */
export async function replaceFile(
  file: Express.Multer.File,
  projectId: string,
  folder: string,
  oldFileName: string
): Promise<FileUploadResponse> {
  // Try to delete old file (ignore if not found)
  try {
    await deleteFile(projectId, folder, oldFileName);
  } catch (error) {
    if (!(error instanceof FileNotFoundException)) {
      console.warn('Old file not found, proceeding with upload');
    }
  }

  // Extract file ID from old filename
  const fileId = oldFileName.substring(0, oldFileName.lastIndexOf('.'));
  let extension = fileValidation.getFileExtension(file.originalname);
  
  // Fix unusual extensions like "mp.4" -> "mp4"
  if (extension === '4' && file.originalname.toLowerCase().includes('mp')) {
    extension = 'mp4';
  }
  
  const fileName = `${fileId}.${extension}`;

  // Validate file
  fileValidation.validateFile(file);

  const fileType = fileValidation.determineFileType(extension);

  // Resolve upload directory relative to project root (same as server.ts)
  // __dirname in compiled code is dist/services, so we go up 2 levels
  const uploadDir = path.join(__dirname, '..', '..', config.uploadDir);
  
  // Create directories
  const projectDir = path.join(uploadDir, projectId);
  const folderDir = path.join(projectDir, folder);

  if (!objectStore.enabled) await ensureDirectory(folderDir);

  const filePath = path.join(folderDir, fileName);

  let optimized = false;
  let finalSize = file.size;
  let fileBuffer = file.buffer;

  try {
    if (fileType === FileType.IMAGE && fileValidation.isImage(extension)) {
      const optimizedBuffer = await imageOptimization.optimizeImage(file.buffer, extension);
      fileBuffer = optimizedBuffer;
      finalSize = optimizedBuffer.length;
      optimized = file.size > optimizedBuffer.length;
    }

    if (objectStore.enabled) {
      await objectStore.put(objectStore.keyFor(projectId, folder, fileName), fileBuffer, mimeOf(extension, file));
    } else {
      await fs.writeFile(filePath, fileBuffer);
    }
  } catch (error: any) {
    throw new FileStorageError(`Failed to replace file: ${error.message}`);
  }

  const { downloadUrl, directUrl } = urlsFor(projectId, folder, fileName);
  const mimeType = mimeOf(extension, file);

  return {
    fileId,
    url: downloadUrl,
    directUrl,
    fileName,
    originalFileName: file.originalname,
    fileSize: finalSize,
    mimeType,
    fileType,
    projectId,
    folder,
    uploadedAt: new Date().toISOString(),
    optimized,
  };
}

/**
 * List files in a project/folder
 */
export async function listFiles(
  projectId: string,
  folder: string | null = null
): Promise<FileListResponse> {
  if (objectStore.enabled) {
    const prefix = folder ? `${projectId}/${folder}/` : `${projectId}/`;
    const objects = await objectStore.list(prefix);
    const files: FileInfo[] = objects.map((o) => {
      const parts = o.key.split('/');
      const name = parts[parts.length - 1];
      const ext = fileValidation.getFileExtension(name);
      return {
        fileName: name,
        fileSize: o.size,
        mimeType: MimeTypes[ext] || 'application/octet-stream',
        url: objectStore.publicUrlFor(o.key),
        projectId,
        folder: parts.slice(1, -1).join('/'),
        lastModified: o.lastModified.toISOString(),
      };
    });
    return { files, totalFiles: files.length, totalSize: files.reduce((a, f) => a + f.fileSize, 0) };
  }

  // Resolve upload directory relative to project root (same as server.ts)
  // __dirname in compiled code is dist/services, so we go up 2 levels
  const uploadDir = path.join(__dirname, '..', '..', config.uploadDir);
  
  const basePath = folder
    ? path.join(uploadDir, projectId, folder)
    : path.join(uploadDir, projectId);

  try {
    await fs.access(basePath);
  } catch {
    return {
      files: [],
      totalFiles: 0,
      totalSize: 0,
    };
  }

  const files: FileInfo[] = [];
  let totalSize = 0;

  async function scanDirectory(dirPath: string, relativePath: string = ''): Promise<void> {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);

      if (entry.isDirectory()) {
        await scanDirectory(fullPath, path.join(relativePath, entry.name));
      } else if (entry.isFile()) {
        const stats = await fs.stat(fullPath);
        const extension = fileValidation.getFileExtension(entry.name);
        const actualFolder = relativePath || folder || '';

        const fileInfo: FileInfo = {
          fileName: entry.name,
          fileSize: stats.size,
          mimeType: MimeTypes[extension] || 'application/octet-stream',
          url: `${config.baseUrl}/api/file/${projectId}/${actualFolder}/${entry.name}`,
          projectId,
          folder: actualFolder,
          lastModified: stats.mtime.toISOString(),
        };

        files.push(fileInfo);
        totalSize += stats.size;
      }
    }
  }

  await scanDirectory(basePath);

  return {
    files,
    totalFiles: files.length,
    totalSize,
  };
}

