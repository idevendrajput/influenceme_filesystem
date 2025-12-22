import { v4 as uuidv4 } from 'uuid';
import config from '../config/config';
import { MimeTypes, FileType, FileUploadResponse, FileListResponse, FileInfo } from '../types';
import * as fileValidation from './fileValidation';
import * as imageOptimization from './imageOptimization';
import { FileNotFoundException, FileStorageError } from '../middleware/errorHandler';
import * as s3Service from './s3Service';

/**
 * Upload a single file to Wasabi S3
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
  const extension = fileValidation.getFileExtension(file.originalname);
  const fileName = `${fileId}.${extension}`;
  const fileType = fileValidation.determineFileType(extension);

  let optimized = false;
  let finalSize = file.size;
  let fileBuffer = file.buffer;

  try {
    // Optimize images before uploading to S3
    if (fileType === FileType.IMAGE && fileValidation.isImage(extension)) {
      const optimizedBuffer = await imageOptimization.optimizeImage(file.buffer, extension);
      fileBuffer = optimizedBuffer;
      finalSize = optimizedBuffer.length;
      optimized = file.size > optimizedBuffer.length;
    }

    // Upload to Wasabi S3
    const mimeType = file.mimetype || MimeTypes[extension] || 'application/octet-stream';
    await s3Service.uploadToS3(fileBuffer, projectId, folder, fileName, mimeType);
  } catch (error: any) {
    throw new FileStorageError(`Failed to store file: ${error.message}`);
  }

  // Generate URLs (same format as before for API compatibility)
  const downloadUrl = `${config.baseUrl}/api/file/${projectId}/${folder}/${fileName}`;
  const directUrl = downloadUrl; // For S3, both URLs point to the same endpoint

  return {
    fileId,
    url: downloadUrl,
    directUrl,
    fileName,
    originalFileName: file.originalname,
    fileSize: finalSize,
    mimeType: file.mimetype || MimeTypes[extension] || 'application/octet-stream',
    fileType,
    projectId,
    folder,
    uploadedAt: new Date().toISOString(),
    optimized,
  };
}

/**
 * Upload multiple files to Wasabi S3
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
 * Get file path (for compatibility - returns S3 key format)
 */
export function getFilePath(projectId: string, folder: string, fileName: string): string {
  return `${projectId}/${folder}/${fileName}`;
}

/**
 * Check if file exists in S3
 */
export async function fileExists(
  projectId: string,
  folder: string,
  fileName: string
): Promise<boolean> {
  try {
    return await s3Service.fileExistsInS3(projectId, folder, fileName);
  } catch (error) {
    return false;
  }
}

/**
 * Delete a file from S3
 */
export async function deleteFile(
  projectId: string,
  folder: string,
  fileName: string
): Promise<boolean> {
  try {
    // Check if file exists first
    const exists = await s3Service.fileExistsInS3(projectId, folder, fileName);
    if (!exists) {
      throw new FileNotFoundException(`File not found: ${projectId}/${folder}/${fileName}`);
    }

    await s3Service.deleteFromS3(projectId, folder, fileName);
    return true;
  } catch (error: any) {
    if (error instanceof FileNotFoundException) {
      throw error;
    }
    throw new FileStorageError(`Failed to delete file: ${error.message}`);
  }
}

/**
 * Replace existing file in S3
 */
export async function replaceFile(
  file: Express.Multer.File,
  projectId: string,
  folder: string,
  oldFileName: string
): Promise<FileUploadResponse> {
  // Try to delete old file (ignore if not found)
  try {
    const exists = await s3Service.fileExistsInS3(projectId, folder, oldFileName);
    if (exists) {
      await s3Service.deleteFromS3(projectId, folder, oldFileName);
    }
  } catch (error) {
    console.warn('Old file not found, proceeding with upload');
  }

  // Extract file ID from old filename
  const fileId = oldFileName.substring(0, oldFileName.lastIndexOf('.'));
  const extension = fileValidation.getFileExtension(file.originalname);
  const fileName = `${fileId}.${extension}`;

  // Validate file
  fileValidation.validateFile(file);

  const fileType = fileValidation.determineFileType(extension);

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

    // Upload to S3
    const mimeType = file.mimetype || MimeTypes[extension] || 'application/octet-stream';
    await s3Service.uploadToS3(fileBuffer, projectId, folder, fileName, mimeType);
  } catch (error: any) {
    throw new FileStorageError(`Failed to replace file: ${error.message}`);
  }

  const downloadUrl = `${config.baseUrl}/api/file/${projectId}/${folder}/${fileName}`;
  const directUrl = downloadUrl;

  return {
    fileId,
    url: downloadUrl,
    directUrl,
    fileName,
    originalFileName: file.originalname,
    fileSize: finalSize,
    mimeType: file.mimetype || MimeTypes[extension] || 'application/octet-stream',
    fileType,
    projectId,
    folder,
    uploadedAt: new Date().toISOString(),
    optimized,
  };
}

/**
 * List files in S3 bucket (for a project/folder)
 */
export async function listFiles(
  projectId: string,
  folder: string | null = null
): Promise<FileListResponse> {
  try {
    const s3Files = await s3Service.listFilesInS3(projectId, folder);

    const files: FileInfo[] = [];
    let totalSize = 0;

    for (const s3File of s3Files) {
      // Extract folder and fileName from S3 key
      // Key format: projectId/folder/fileName or projectId/fileName
      const keyParts = s3File.key.split('/');
      const actualFolder = keyParts.length > 2 ? keyParts[1] : folder || '';
      const fileName = keyParts[keyParts.length - 1];

      // Skip if we're filtering by folder and this file is in a different folder
      if (folder && actualFolder !== folder) {
        continue;
      }

      const extension = fileValidation.getFileExtension(fileName);

      const fileInfo: FileInfo = {
        fileName,
        fileSize: s3File.size,
        mimeType: s3File.contentType || MimeTypes[extension] || 'application/octet-stream',
        url: `${config.baseUrl}/api/file/${projectId}/${actualFolder}/${fileName}`,
        projectId,
        folder: actualFolder,
        lastModified: s3File.lastModified.toISOString(),
      };

      files.push(fileInfo);
      totalSize += s3File.size;
    }

    return {
      files,
      totalFiles: files.length,
      totalSize,
    };
  } catch (error: any) {
    // If error, return empty list (for compatibility)
    console.error('Error listing files from S3:', error.message);
    return {
      files: [],
      totalFiles: 0,
      totalSize: 0,
    };
  }
}

/**
 * Get file stream from S3 (for download)
 */
export async function getFileStream(
  projectId: string,
  folder: string,
  fileName: string
): Promise<{ stream: NodeJS.ReadableStream; contentType: string; contentLength: number }> {
  try {
    const exists = await s3Service.fileExistsInS3(projectId, folder, fileName);
    if (!exists) {
      throw new FileNotFoundException(`File not found: ${projectId}/${folder}/${fileName}`);
    }

    return await s3Service.downloadFromS3(projectId, folder, fileName);
  } catch (error: any) {
    if (error instanceof FileNotFoundException) {
      throw error;
    }
    throw new FileStorageError(`Failed to get file: ${error.message}`);
  }
}

/**
 * Get presigned URL for file access
 */
export async function getPresignedUrl(
  projectId: string,
  folder: string,
  fileName: string
): Promise<string> {
  try {
    const exists = await s3Service.fileExistsInS3(projectId, folder, fileName);
    if (!exists) {
      throw new FileNotFoundException(`File not found: ${projectId}/${folder}/${fileName}`);
    }

    return await s3Service.getPresignedUrl(projectId, folder, fileName);
  } catch (error: any) {
    if (error instanceof FileNotFoundException) {
      throw error;
    }
    throw new FileStorageError(`Failed to get presigned URL: ${error.message}`);
  }
}
