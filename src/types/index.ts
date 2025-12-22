import { Request } from 'express';

export enum FileType {
  IMAGE = 'IMAGE',
  DOCUMENT = 'DOCUMENT',
  VIDEO = 'VIDEO',
  OTHER = 'OTHER',
}

export interface FileUploadResponse {
  fileId: string;
  url: string;
  directUrl: string;
  fileName: string;
  originalFileName: string;
  fileSize: number;
  mimeType: string;
  fileType: FileType;
  projectId: string;
  folder: string;
  uploadedAt: string;
  optimized: boolean;
}

export interface FileInfo {
  fileName: string;
  fileSize: number;
  mimeType: string;
  url: string;
  projectId: string;
  folder: string;
  lastModified: string;
}

export interface FileListResponse {
  files: FileInfo[];
  totalFiles: number;
  totalSize: number;
}

export interface BaseResponse<T> {
  success: boolean;
  message: string;
  data: T | null;
}

export interface AuthenticatedRequest extends Request {
  projectId?: string;
}

export interface Config {
  port: number;
  nodeEnv: string;
  uploadDir: string;
  baseUrl: string;
  maxImageSize: number;
  maxDocumentSize: number;
  maxVideoSize: number;
  maxRequestSize: number;
  imageOptimization: {
    enabled: boolean;
    quality: number;
    maxWidth: number;
    maxHeight: number;
  };
  apiKeys: Record<string, string>;
  allowedTypes: {
    image: string[];
    document: string[];
    video: string[];
  };
  corsOrigins: string;
  wasabi: {
    accessKey: string;
    secretKey: string;
    bucket: string;
    region: string;
    endpoint: string;
    usePresignedUrls: boolean;
  };
}

export const MimeTypes: Record<string, string> = {
  // Images
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',

  // Documents
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',

  // Videos
  mp4: 'video/mp4',
  avi: 'video/x-msvideo',
  mov: 'video/quicktime',
  mkv: 'video/x-matroska',
};

export const Endpoints = {
  START_NODE: '/api',
  HEALTH: '/health',
  FILE_UPLOAD: '/upload',
  FILE_UPLOAD_MULTIPLE: '/upload/multiple',
  FILE_DOWNLOAD: '/file',
  FILE_DELETE: '/file/delete',
  FILE_REPLACE: '/file/replace',
  FILE_LIST: '/files',
};

