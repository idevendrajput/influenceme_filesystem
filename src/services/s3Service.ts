import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Readable } from 'stream';
import config from '../config/config';

/**
 * Initialize S3 client for Wasabi
 */
const s3Client = new S3Client({
  region: config.wasabi.region,
  endpoint: config.wasabi.endpoint,
  credentials: {
    accessKeyId: config.wasabi.accessKey,
    secretAccessKey: config.wasabi.secretKey,
  },
  forcePathStyle: true, // Required for Wasabi
});

// Log Wasabi configuration (without sensitive data)
console.log('☁️  Wasabi S3 Configuration:');
console.log(`   Region: ${config.wasabi.region}`);
console.log(`   Endpoint: ${config.wasabi.endpoint}`);
console.log(`   Bucket: ${config.wasabi.bucket}`);
console.log(`   Access Key: ${config.wasabi.accessKey.substring(0, 8)}...`);

/**
 * Get S3 key (path) for a file
 */
function getS3Key(projectId: string, folder: string, fileName: string): string {
  return `${projectId}/${folder}/${fileName}`;
}

/**
 * Upload file to Wasabi S3
 * Uses streaming for memory efficiency
 */
export async function uploadToS3(
  buffer: Buffer,
  projectId: string,
  folder: string,
  fileName: string,
  mimeType: string
): Promise<void> {
  const key = getS3Key(projectId, folder, fileName);

  const command = new PutObjectCommand({
    Bucket: config.wasabi.bucket,
    Key: key,
    Body: buffer,
    ContentType: mimeType,
    // Cache control for better performance
    CacheControl: 'public, max-age=31536000, immutable',
  });

  try {
    await s3Client.send(command);
    console.log(`✅ File uploaded to Wasabi: ${key}`);
  } catch (error: any) {
    // Provide more helpful error messages for common Wasabi issues
    if (error.message && error.message.includes('endpoint')) {
      throw new Error(
        `Failed to upload file to S3: ${error.message}. ` +
        `Please ensure the endpoint (${config.wasabi.endpoint}) matches the bucket's region. ` +
        `Bucket: ${config.wasabi.bucket}, Region: ${config.wasabi.region}`
      );
    }
    throw new Error(`Failed to upload file to S3: ${error.message}`);
  }
}

/**
 * Download file from Wasabi S3
 * Returns a stream for memory efficiency
 */
export async function downloadFromS3(
  projectId: string,
  folder: string,
  fileName: string
): Promise<{ stream: Readable; contentType: string; contentLength: number }> {
  const key = getS3Key(projectId, folder, fileName);

  const command = new GetObjectCommand({
    Bucket: config.wasabi.bucket,
    Key: key,
  });

  try {
    const response = await s3Client.send(command);
    
    if (!response.Body) {
      throw new Error('File not found in S3');
    }

    const stream = response.Body as Readable;
    const contentType = response.ContentType || 'application/octet-stream';
    const contentLength = response.ContentLength || 0;

    return { stream, contentType, contentLength };
  } catch (error: any) {
    if (error.name === 'NoSuchKey' || error.name === 'NotFound') {
      throw new Error(`File not found: ${projectId}/${folder}/${fileName}`);
    }
    throw new Error(`Failed to download file from S3: ${error.message}`);
  }
}

/**
 * Check if file exists in S3
 */
export async function fileExistsInS3(
  projectId: string,
  folder: string,
  fileName: string
): Promise<boolean> {
  const key = getS3Key(projectId, folder, fileName);

  const command = new HeadObjectCommand({
    Bucket: config.wasabi.bucket,
    Key: key,
  });

  try {
    await s3Client.send(command);
    return true;
  } catch (error: any) {
    if (error.name === 'NotFound' || error.name === 'NoSuchKey') {
      return false;
    }
    throw new Error(`Failed to check file existence: ${error.message}`);
  }
}

/**
 * Delete file from Wasabi S3
 */
export async function deleteFromS3(
  projectId: string,
  folder: string,
  fileName: string
): Promise<void> {
  const key = getS3Key(projectId, folder, fileName);

  const command = new DeleteObjectCommand({
    Bucket: config.wasabi.bucket,
    Key: key,
  });

  try {
    await s3Client.send(command);
  } catch (error: any) {
    throw new Error(`Failed to delete file from S3: ${error.message}`);
  }
}

/**
 * Get presigned URL for file access (valid for 1 hour)
 * More efficient than proxying through the service
 */
export async function getPresignedUrl(
  projectId: string,
  folder: string,
  fileName: string,
  expiresIn: number = 3600
): Promise<string> {
  const key = getS3Key(projectId, folder, fileName);

  const command = new GetObjectCommand({
    Bucket: config.wasabi.bucket,
    Key: key,
  });

  try {
    const url = await getSignedUrl(s3Client, command, { expiresIn });
    return url;
  } catch (error: any) {
    throw new Error(`Failed to generate presigned URL: ${error.message}`);
  }
}

/**
 * List files in S3 bucket (for a project/folder)
 */
export async function listFilesInS3(
  projectId: string,
  folder: string | null = null
): Promise<Array<{ key: string; size: number; lastModified: Date; contentType?: string }>> {
  const prefix = folder
    ? `${projectId}/${folder}/`
    : `${projectId}/`;

  const files: Array<{ key: string; size: number; lastModified: Date; contentType?: string }> = [];
  let continuationToken: string | undefined;

  do {
    const command = new ListObjectsV2Command({
      Bucket: config.wasabi.bucket,
      Prefix: prefix,
      ContinuationToken: continuationToken,
    });

    try {
      const response = await s3Client.send(command);

      if (response.Contents) {
        for (const object of response.Contents) {
          if (object.Key && object.Size !== undefined && object.LastModified) {
            files.push({
              key: object.Key,
              size: object.Size,
              lastModified: object.LastModified,
              contentType: undefined, // Would need HeadObject to get this, skipping for performance
            });
          }
        }
      }

      continuationToken = response.NextContinuationToken;
    } catch (error: any) {
      throw new Error(`Failed to list files from S3: ${error.message}`);
    }
  } while (continuationToken);

  return files;
}

/**
 * Get file metadata from S3
 */
export async function getFileMetadata(
  projectId: string,
  folder: string,
  fileName: string
): Promise<{ size: number; contentType: string; lastModified: Date }> {
  const key = getS3Key(projectId, folder, fileName);

  const command = new HeadObjectCommand({
    Bucket: config.wasabi.bucket,
    Key: key,
  });

  try {
    const response = await s3Client.send(command);
    
    return {
      size: response.ContentLength || 0,
      contentType: response.ContentType || 'application/octet-stream',
      lastModified: response.LastModified || new Date(),
    };
  } catch (error: any) {
    if (error.name === 'NotFound' || error.name === 'NoSuchKey') {
      throw new Error(`File not found: ${projectId}/${folder}/${fileName}`);
    }
    throw new Error(`Failed to get file metadata: ${error.message}`);
  }
}

