import axios from 'axios';
import sharp from 'sharp';
import type { IImageRepository } from './interfaces/image.repository';
import { env } from '../config/env';
import { logger } from '../services/logger';

export class ImageRepository implements IImageRepository {
  async downloadImage(url: string): Promise<Buffer> {
    try {
      logger.debug('Downloading image', { url });

      const response = await axios.get(url, {
        responseType: 'arraybuffer',
        timeout: env.IMAGE_PROCESSING_TIMEOUT_MS,
        maxContentLength: env.MAX_IMAGE_SIZE_MB * 1024 * 1024,
        headers: {
          'User-Agent': 'workflow-app-worker/1.0',
        },
      });

      const buffer = Buffer.from(response.data);

      logger.debug('Image downloaded successfully', {
        url,
        size: buffer.length,
        contentType: response.headers['content-type'],
      });

      return buffer;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Failed to download image', {
        url,
        error: errorMessage,
      });

      throw new Error(`Failed to download image from ${url}: ${errorMessage}`);
    }
  }

  async uploadImage(buffer: Buffer, key: string): Promise<string> {
    // This would typically upload to cloud storage (GCS, S3, etc.)
    // For now, we'll return a placeholder URL
    // In production, this would integrate with Google Cloud Storage

    logger.debug('Uploading image', { key, size: buffer.length });

    // TODO: Implement actual cloud storage upload
    // Example for GCS:
    // const storage = new Storage();
    // const bucket = storage.bucket(env.GCS_BUCKET_NAME);
    // const file = bucket.file(key);
    // await file.save(buffer);
    // return file.publicUrl();

    return `https://storage.googleapis.com/workflow-app-images/${key}`;
  }

  async getImageMetadata(buffer: Buffer): Promise<Record<string, unknown>> {
    try {
      const metadata = await sharp(buffer).metadata();

      return {
        width: metadata.width,
        height: metadata.height,
        format: metadata.format,
        size: buffer.length,
        channels: metadata.channels,
        density: metadata.density,
        hasAlpha: metadata.hasAlpha,
        orientation: metadata.orientation,
      };
    } catch (error) {
      logger.error('Failed to get image metadata', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });

      throw new Error(
        `Failed to get image metadata: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    }
  }
}
