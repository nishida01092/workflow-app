import type { ProcessedImage } from '../../entity/image-processing';

export interface IImageProcessorService {
  resize(buffer: Buffer, config: unknown): Promise<ProcessedImage>;
  convertFormat(buffer: Buffer, config: unknown): Promise<ProcessedImage>;
  compress(buffer: Buffer, config: unknown): Promise<ProcessedImage>;

  processImage(buffer: Buffer, nodeType: string, config: unknown): Promise<ProcessedImage>;
}
