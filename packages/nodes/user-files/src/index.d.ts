import { BaseUnifiedNode } from '@workflow-app/node-core';
import type {
  DynamicNodeMetadata,
  NodeContext,
  NodeInput,
  NodeExecutionResult,
  NodeAction,
  NodeParameter,
} from '@workflow-app/node-core';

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
  maxFileSize?: number;
  maxFiles?: number;
  autoStart?: boolean;
}

export interface UploadResult {
  files: UploadedFile[];
  totalSize: number;
  uploadedAt: Date;
}

export interface CameraConfig {
  facingMode?: 'user' | 'environment';
  quality?: number;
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

export interface UserFilesErrorCode {
  UPLOAD_SIZE_EXCEEDED: 'UF_001';
  UPLOAD_TYPE_NOT_ALLOWED: 'UF_002';
  UPLOAD_FAILED: 'UF_003';
  FILE_NOT_FOUND: 'UF_004';
  DOWNLOAD_FAILED: 'UF_005';
  PREVIEW_NOT_SUPPORTED: 'UF_006';
  SESSION_EXPIRED: 'UF_007';
  QUOTA_EXCEEDED: 'UF_008';
  CONVERSION_FAILED: 'UF_009';
  PERMISSION_DENIED: 'UF_010';
}

export class UserFilesNode extends BaseUnifiedNode {
  constructor();
  
  execute(
    inputs: NodeInput,
    context: NodeContext,
    action?: string
  ): Promise<NodeExecutionResult>;
}

export { UserFilesNode as default };