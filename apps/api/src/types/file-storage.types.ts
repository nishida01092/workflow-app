export interface FileMetadata {
  id: string;
  originalName: string;
  mimeType: string;
  size: number;
  uploadedBy: string;
  uploadedAt: Date;
  expiresAt: Date;
  checksum: string;
}

export interface StoredFile {
  metadata: FileMetadata;
  data: Buffer;
  url?: string;
}