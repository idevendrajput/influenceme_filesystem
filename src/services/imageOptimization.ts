import sharp from 'sharp';
import config from '../config/config';

/**
 * Format bytes to human-readable string
 */
function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
}

/**
 * Optimize image using Sharp
 */
export async function optimizeImage(buffer: Buffer, extension: string): Promise<Buffer> {
  if (!config.imageOptimization.enabled) {
    return buffer;
  }

  try {
    const image = sharp(buffer);
    const metadata = await image.metadata();

    console.log(
      `📸 Optimizing image: ${metadata.width}x${metadata.height}, format: ${metadata.format}`
    );

    // Resize if needed
    if (
      metadata.width &&
      metadata.height &&
      (metadata.width > config.imageOptimization.maxWidth ||
        metadata.height > config.imageOptimization.maxHeight)
    ) {
      image.resize(config.imageOptimization.maxWidth, config.imageOptimization.maxHeight, {
        fit: 'inside',
        withoutEnlargement: true,
      });
    }

    // Convert and compress based on format
    let optimized: Buffer;
    const quality = config.imageOptimization.quality;

    switch (extension.toLowerCase()) {
      case 'jpg':
      case 'jpeg':
        optimized = await image.jpeg({ quality, mozjpeg: true }).toBuffer();
        break;
      case 'png':
        optimized = await image.png({ quality, compressionLevel: 9 }).toBuffer();
        break;
      case 'webp':
        optimized = await image.webp({ quality }).toBuffer();
        break;
      case 'gif':
        // GIF optimization is tricky, just copy as-is
        optimized = buffer;
        break;
      default:
        optimized = buffer;
    }

    const originalSize = buffer.length;
    const optimizedSize = optimized.length;
    const savings = ((originalSize - optimizedSize) / originalSize) * 100;

    console.log(
      `✅ Optimization complete: ${formatBytes(originalSize)} → ${formatBytes(
        optimizedSize
      )} (saved ${savings.toFixed(1)}%)`
    );

    return optimized;
  } catch (error: any) {
    console.error('❌ Image optimization failed:', error.message);
    // Return original buffer if optimization fails
    return buffer;
  }
}

/**
 * Get optimization info
 */
export function getOptimizationInfo(originalSize: number, optimizedSize: number): string {
  const savings = ((originalSize - optimizedSize) / originalSize) * 100;
  return `Image optimized: ${formatBytes(originalSize)} → ${formatBytes(
    optimizedSize
  )} (saved ${savings.toFixed(1)}%)`;
}

export { formatBytes };

