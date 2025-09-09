// User Files Node Types

// File Upload Types
export interface UploadedFile {
  id: string;
  name: string;
  size: number;
  type: string;
  lastModified: Date;
  url: string;
  data?: Buffer;
}

export interface UploadConfig {
  multiple?: boolean;
  accept?: string;
  maxFileSize?: number; // in MB
  maxFiles?: number;
  autoStart?: boolean;
}

export interface UploadResult {
  files: UploadedFile[];
  totalSize: number;
  uploadedAt: Date;
}

// Camera Capture Types
export interface CameraConfig {
  facingMode?: 'user' | 'environment';
  quality?: number; // 0-1
  format?: 'jpeg' | 'png' | 'webp';
  maxWidth?: number;
  maxHeight?: number;
}

export interface CapturedImage {
  data: Buffer;
  format: string;
  width: number;
  height: number;
  size: number;
}

export interface CaptureResult {
  image: CapturedImage;
  capturedAt: Date;
  metadata: {
    deviceId?: string;
    facingMode: string;
  };
}

// Clipboard Types
export interface ClipboardConfig {
  acceptTypes?: Array<'image' | 'text' | 'html'>;
  autoDetect?: boolean;
}

export interface ClipboardContent {
  type: 'image' | 'text' | 'html';
  data: Buffer | string;
  format?: string;
  size: number;
}

export interface PasteResult {
  content: ClipboardContent;
  pastedAt: Date;
}

// Download Types
export interface DownloadConfig {
  filename: string;
  autoDownload?: boolean;
  showPreview?: boolean;
  compression?: 'none' | 'zip' | 'gzip';
}

export interface DownloadResult {
  downloaded: boolean;
  filename: string;
  size: number;
  downloadedAt?: Date;
}

// ZIP Download Types
export interface ZipConfig {
  archiveName: string;
  compressionLevel?: number; // 0-9
  includeMetadata?: boolean;
}

export interface ZipResult {
  archiveName: string;
  fileCount: number;
  totalSize: number;
  compressedSize: number;
  downloadedAt?: Date;
}

// Preview Types
export interface PreviewConfig {
  displayMode?: 'inline' | 'modal' | 'new-tab';
  maxPreviewSize?: number; // in MB
  enableZoom?: boolean;
  enableDownload?: boolean;
}

export interface PreviewResult {
  previewed: boolean;
  fileType: string;
  viewerType: string;
  userAction?: string;
}

// File Storage Types
export interface FileMetadata {
  id: string;
  originalName: string;
  mimeType: string;
  size: number;
  uploadedBy: string;
  uploadedAt: Date;
  expiresAt?: Date;
  checksum?: string;
}

export interface StoredFile {
  metadata: FileMetadata;
  data: Buffer;
  url?: string;
}

// Error Types
export enum UserFilesErrorCode {
  UPLOAD_SIZE_EXCEEDED = 'UF_001',
  UPLOAD_TYPE_NOT_ALLOWED = 'UF_002',
  UPLOAD_FAILED = 'UF_003',
  FILE_NOT_FOUND = 'UF_004',
  DOWNLOAD_FAILED = 'UF_005',
  PREVIEW_NOT_SUPPORTED = 'UF_006',
  SESSION_EXPIRED = 'UF_007',
  QUOTA_EXCEEDED = 'UF_008',
  CONVERSION_FAILED = 'UF_009',
  PERMISSION_DENIED = 'UF_010'
}

export interface UserFilesError extends Error {
  code: UserFilesErrorCode;
  details?: Record<string, any>;
}

// Session Types
export interface UserSession {
  id: string;
  userId: string;
  createdAt: Date;
  expiresAt: Date;
  permissions: string[];
}

// Progress Types
export interface UploadProgress {
  fileId: string;
  fileName: string;
  bytesUploaded: number;
  totalBytes: number;
  percentage: number;
  speed?: number; // bytes per second
  remainingTime?: number; // seconds
}

export interface DownloadProgress {
  fileId: string;
  fileName: string;
  bytesDownloaded: number;
  totalBytes: number;
  percentage: number;
  speed?: number;
  remainingTime?: number;
}