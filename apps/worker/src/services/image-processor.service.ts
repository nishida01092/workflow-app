import sharp from 'sharp';
import { z } from 'zod';
import type { IImageProcessorService } from './interfaces/image-processor.service';
import type { ProcessedImage } from '../entity/image-processing';
import { logger } from './logger';

// Schema definitions for configuration validation
const ResizeConfigSchema = z.object({
  width: z.number().optional(),
  height: z.number().optional(),
  fit: z.enum(['cover', 'contain', 'fill', 'inside', 'outside']).optional(),
  position: z.enum(['center', 'top', 'bottom', 'left', 'right']).optional(),
  withoutEnlargement: z.boolean().default(true),
});

const FormatConvertConfigSchema = z.object({
  format: z.enum(['jpeg', 'png', 'webp']),
  quality: z.number().min(1).max(100).default(80),
  progressive: z.boolean().default(false),
});

const CompressConfigSchema = z.object({
  quality: z.number().min(1).max(100).default(80),
  effort: z.number().min(1).max(10).default(4),
  lossless: z.boolean().default(false),
});

export class ImageProcessorService implements IImageProcessorService {
  async resize(buffer: Buffer, config: unknown): Promise<ProcessedImage> {
    const parsedConfig = ResizeConfigSchema.parse(config);

    logger.debug('Resizing image', { config: parsedConfig });

    const pipeline = sharp(buffer);
    await pipeline.metadata();

    pipeline.resize({
      width: parsedConfig.width,
      height: parsedConfig.height,
      fit: parsedConfig.fit as any,
      position: parsedConfig.position as any,
      withoutEnlargement: parsedConfig.withoutEnlargement,
    });

    const outputBuffer = await pipeline.toBuffer();
    const outputMetadata = await sharp(outputBuffer).metadata();

    return {
      buffer: outputBuffer,
      metadata: {
        width: outputMetadata.width,
        height: outputMetadata.height,
        format: outputMetadata.format,
        size: outputBuffer.length,
        channels: outputMetadata.channels,
        density: outputMetadata.density,
      },
    };
  }

  async convertFormat(buffer: Buffer, config: unknown): Promise<ProcessedImage> {
    const parsedConfig = FormatConvertConfigSchema.parse(config);

    logger.debug('Converting image format', { config: parsedConfig });

    const pipeline = sharp(buffer);
    await pipeline.metadata();

    switch (parsedConfig.format) {
      case 'jpeg':
        pipeline.jpeg({
          quality: parsedConfig.quality,
          progressive: parsedConfig.progressive,
        });
        break;
      case 'png':
        pipeline.png({
          quality: parsedConfig.quality,
          progressive: parsedConfig.progressive,
        });
        break;
      case 'webp':
        pipeline.webp({
          quality: parsedConfig.quality,
        });
        break;
    }

    const outputBuffer = await pipeline.toBuffer();
    const outputMetadata = await sharp(outputBuffer).metadata();

    return {
      buffer: outputBuffer,
      metadata: {
        width: outputMetadata.width,
        height: outputMetadata.height,
        format: parsedConfig.format,
        size: outputBuffer.length,
        channels: outputMetadata.channels,
        density: outputMetadata.density,
      },
    };
  }

  async compress(buffer: Buffer, config: unknown): Promise<ProcessedImage> {
    const parsedConfig = CompressConfigSchema.parse(config);

    logger.debug('Compressing image', { config: parsedConfig });

    const pipeline = sharp(buffer);
    const metadata = await pipeline.metadata();

    // Apply compression based on format
    switch (metadata.format) {
      case 'jpeg':
        pipeline.jpeg({
          quality: parsedConfig.quality,
          progressive: true,
        });
        break;
      case 'png':
        pipeline.png({
          quality: parsedConfig.quality,
          compressionLevel: parsedConfig.effort,
        });
        break;
      case 'webp':
        pipeline.webp({
          quality: parsedConfig.quality,
          effort: parsedConfig.effort,
          lossless: parsedConfig.lossless,
        });
        break;
      default:
        // Convert to JPEG for other formats
        pipeline.jpeg({
          quality: parsedConfig.quality,
          progressive: true,
        });
    }

    const outputBuffer = await pipeline.toBuffer();
    const outputMetadata = await sharp(outputBuffer).metadata();

    return {
      buffer: outputBuffer,
      metadata: {
        width: outputMetadata.width,
        height: outputMetadata.height,
        format: outputMetadata.format || metadata.format,
        size: outputBuffer.length,
        channels: outputMetadata.channels,
        density: outputMetadata.density,
      },
    };
  }

  async processImage(buffer: Buffer, nodeType: string, config: unknown): Promise<ProcessedImage> {
    logger.info('Processing image', { nodeType });

    switch (nodeType) {
      case 'resize':
        return this.resize(buffer, config);
      case 'format-convert':
        return this.convertFormat(buffer, config);
      case 'compress':
        return this.compress(buffer, config);
      default:
        throw new Error(`Unknown node type: ${nodeType}`);
    }
  }
}
