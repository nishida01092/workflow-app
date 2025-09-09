export interface ImageProcessingConfig {
  resize?: {
    width?: number;
    height?: number;
    fit?: 'cover' | 'contain' | 'fill' | 'inside' | 'outside';
    position?: 'center' | 'top' | 'bottom' | 'left' | 'right';
    withoutEnlargement?: boolean;
  };
  format?: {
    format: 'jpeg' | 'png' | 'webp';
    quality?: number;
    progressive?: boolean;
  };
  compress?: {
    quality?: number;
    effort?: number;
    lossless?: boolean;
  };
}

export interface ImageMetadata {
  width?: number;
  height?: number;
  format?: string;
  size: number;
  channels?: number;
  density?: number;
  [key: string]: unknown;
}

export interface ProcessedImage {
  buffer: Buffer;
  metadata: ImageMetadata;
}
