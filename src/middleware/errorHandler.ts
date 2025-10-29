import { Request, Response, NextFunction } from 'express';

/**
 * Custom error classes
 */
export class FileStorageError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number = 500) {
    super(message);
    this.name = 'FileStorageError';
    this.statusCode = statusCode;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class FileNotFoundException extends FileStorageError {
  constructor(message: string = 'File not found') {
    super(message, 404);
    this.name = 'FileNotFoundException';
  }
}

export class InvalidFileTypeError extends FileStorageError {
  constructor(message: string = 'Invalid file type') {
    super(message, 400);
    this.name = 'InvalidFileTypeError';
  }
}

export class FileSizeLimitError extends FileStorageError {
  constructor(message: string = 'File size exceeds limit') {
    super(message, 400);
    this.name = 'FileSizeLimitError';
  }
}

export class UnauthorizedError extends FileStorageError {
  constructor(message: string = 'Unauthorized') {
    super(message, 401);
    this.name = 'UnauthorizedError';
  }
}

/**
 * Global error handler middleware
 */
export function errorHandler(
  err: any,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  console.error('Error:', err);

  // Multer errors
  if (err.code === 'LIMIT_FILE_SIZE') {
    res.status(400).json({
      success: false,
      message: 'File size exceeds the allowed limit',
      data: null,
    });
    return;
  }

  if (err.code === 'LIMIT_FILE_COUNT') {
    res.status(400).json({
      success: false,
      message: 'Too many files uploaded',
      data: null,
    });
    return;
  }

  if (err.code === 'LIMIT_UNEXPECTED_FILE') {
    res.status(400).json({
      success: false,
      message: 'Unexpected file field',
      data: null,
    });
    return;
  }

  // Custom errors
  if (err instanceof FileStorageError) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
      data: null,
    });
    return;
  }

  // Default server error
  res.status(500).json({
    success: false,
    message: err.message || 'Internal server error',
    data: null,
  });
}

