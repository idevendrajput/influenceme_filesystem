import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
} from '@aws-sdk/client-s3';
import dotenv from 'dotenv';

dotenv.config();

/**
 * Optional S3-compatible object storage (Cloudflare R2).
 *
 * Enabled when R2_ACCOUNT_ID (or R2_ENDPOINT), R2_ACCESS_KEY_ID,
 * R2_SECRET_ACCESS_KEY, R2_BUCKET and R2_PUBLIC_URL are all set. Otherwise
 * the service keeps storing files on local disk exactly as before.
 *
 * Objects are keyed `<projectId>/<folder>/<fileName>` and served from
 * `${R2_PUBLIC_URL}/<key>` (r2.dev URL or a custom domain such as cdn.example.com).
 */
const accountId = process.env.R2_ACCOUNT_ID || '';
const endpoint =
  process.env.R2_ENDPOINT || (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : '');
const accessKeyId = process.env.R2_ACCESS_KEY_ID || '';
const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY || '';
const bucket = process.env.R2_BUCKET || '';
const publicUrl = (process.env.R2_PUBLIC_URL || '').replace(/\/+$/, '');

export const enabled = Boolean(endpoint && accessKeyId && secretAccessKey && bucket && publicUrl);

const client = enabled
  ? new S3Client({ region: 'auto', endpoint, credentials: { accessKeyId, secretAccessKey } })
  : null;

export function keyFor(projectId: string, folder: string, fileName: string): string {
  return `${projectId}/${folder}/${fileName}`;
}

export function publicUrlFor(key: string): string {
  return `${publicUrl}/${key.split('/').map(encodeURIComponent).join('/')}`;
}

export async function put(key: string, body: Buffer, contentType: string): Promise<void> {
  await client!.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
      // File names are UUIDs, so content never changes under a key.
      CacheControl: 'public, max-age=31536000, immutable',
    })
  );
}

export async function exists(key: string): Promise<boolean> {
  try {
    await client!.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return true;
  } catch (e: any) {
    if (e?.$metadata?.httpStatusCode === 404 || e?.name === 'NotFound') return false;
    throw e;
  }
}

export async function remove(key: string): Promise<void> {
  await client!.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
}

export interface ListedObject {
  key: string;
  size: number;
  lastModified: Date;
}

export async function list(prefix: string): Promise<ListedObject[]> {
  const out: ListedObject[] = [];
  let token: string | undefined;
  do {
    const res = await client!.send(
      new ListObjectsV2Command({ Bucket: bucket, Prefix: prefix, ContinuationToken: token })
    );
    for (const o of res.Contents || []) {
      if (o.Key) out.push({ key: o.Key, size: o.Size || 0, lastModified: o.LastModified || new Date(0) });
    }
    token = res.IsTruncated ? res.NextContinuationToken : undefined;
  } while (token);
  return out;
}

export function describe(): string {
  return enabled ? `R2 bucket "${bucket}" → ${publicUrl}` : 'local disk';
}
