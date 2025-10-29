import config from '../config/config';
import { FileType } from '../types';
import { InvalidFileTypeError, FileSizeLimitError } from '../middleware/errorHandler';

/**
 * Get file extension from filename
 */
export function getFileExtension(filename: string): string {
  if (!filename || typeof filename !== 'string') {
    return '';
  }
  const lastDot = filename.lastIndexOf('.');
  if (lastDot === -1) return '';
  return filename.substring(lastDot + 1).toLowerCase();
}

/**
 * Check if file extension is an image
 */
export function isImage(extension: string): boolean {
  return config.allowedTypes.image.includes(extension.toLowerCase());
}

/**
 * Check if file extension is a document
 */
export function isDocument(extension: string): boolean {
  return config.allowedTypes.document.includes(extension.toLowerCase());
}

/**
 * Check if file extension is a video
 */
export function isVideo(extension: string): boolean {
  return config.allowedTypes.video.includes(extension.toLowerCase());
}

/**
 * Determine file type based on extension
 */
export function determineFileType(extension: string): FileType {
  if (isImage(extension)) return FileType.IMAGE;
  if (isDocument(extension)) return FileType.DOCUMENT;
  if (isVideo(extension)) return FileType.VIDEO;
  return FileType.OTHER;
}

/**
 * Validate file size based on type
 */
export function validateFileSize(file: Express.Multer.File): void {
  const extension = getFileExtension(file.originalname);
  const fileType = determineFileType(extension);

  let maxSize: number;
  switch (fileType) {
    case FileType.IMAGE:
      maxSize = config.maxImageSize;
      break;
    case FileType.DOCUMENT:
      maxSize = config.maxDocumentSize;
      break;
    case FileType.VIDEO:
      maxSize = config.maxVideoSize;
      break;
    default:
      maxSize = config.maxDocumentSize; // Default to document size
  }

  if (file.size > maxSize) {
    const maxSizeMB = (maxSize / (1024 * 1024)).toFixed(2);
    const fileSizeMB = (file.size / (1024 * 1024)).toFixed(2);
    throw new FileSizeLimitError(
      `File size (${fileSizeMB}MB) exceeds the maximum allowed size (${maxSizeMB}MB) for ${fileType} files`
    );
  }
}

/**
 * Validate file type
 */
export function validateFileType(file: Express.Multer.File): void {
  const extension = getFileExtension(file.originalname);

  const allAllowedTypes = [
    ...config.allowedTypes.image,
    ...config.allowedTypes.document,
    ...config.allowedTypes.video,
  ];

  if (!allAllowedTypes.includes(extension.toLowerCase())) {
    throw new InvalidFileTypeError(
      `File type '.${extension}' is not allowed. Allowed types: ${allAllowedTypes.join(', ')}`
    );
  }
}

/**
 * Validate file (type and size)
 */
export function validateFile(file: Express.Multer.File): void {
  if (!file) {
    throw new Error('No file provided');
  }

  // Validate type
  validateFileType(file);

  // Validate size
  validateFileSize(file);
}

