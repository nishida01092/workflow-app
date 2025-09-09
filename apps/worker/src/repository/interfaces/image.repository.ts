export interface IImageRepository {
  downloadImage(url: string): Promise<Buffer>;
  uploadImage(buffer: Buffer, key: string): Promise<string>;
  getImageMetadata(buffer: Buffer): Promise<Record<string, unknown>>;
}
