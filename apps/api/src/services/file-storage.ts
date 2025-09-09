import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import * as crypto from 'node:crypto';
import { Redis } from 'ioredis';
import { Storage } from '@google-cloud/storage';
import type { FileMetadata, StoredFile } from '../types/file-storage.types';

export interface FileStorageConfig {
  provider: 'local' | 'gcs';
  localPath?: string;
  gcsBucket?: string;
  maxFileSize: number;
  ttl: number; // Time to live in seconds
  allowedMimeTypes?: string[];
  useRedisCache: boolean;
}

export class FileStorageService {
  private config: FileStorageConfig;
  private redis?: Redis;
  private gcsStorage?: Storage;
  private gcsBucket?: any;

  constructor(config: FileStorageConfig, redis?: Redis) {
    this.config = config;
    this.redis = redis;

    if (config.provider === 'gcs' && config.gcsBucket) {
      this.gcsStorage = new Storage();
      this.gcsBucket = this.gcsStorage.bucket(config.gcsBucket);
    }
  }

  /**
   * Save a temporary file
   */
  async saveTemporary(
    buffer: Buffer,
    originalName: string,
    mimeType: string,
    userId: string,
    sessionId: string
  ): Promise<string> {
    // Validate file
    this.validateFile(buffer, mimeType);

    // Generate unique file ID
    const fileId = this.generateFileId();
    const metadata: FileMetadata = {
      id: fileId,
      originalName,
      mimeType,
      size: buffer.length,
      uploadedBy: userId,
      uploadedAt: new Date(),
      expiresAt: new Date(Date.now() + this.config.ttl * 1000),
      checksum: this.calculateChecksum(buffer),
    };

    // Save based on provider
    if (this.config.provider === 'local') {
      await this.saveToLocal(fileId, buffer, metadata);
    } else if (this.config.provider === 'gcs') {
      await this.saveToGCS(fileId, buffer, metadata);
    }

    // Cache metadata in Redis if available
    if (this.redis && this.config.useRedisCache) {
      await this.cacheMetadata(fileId, metadata, sessionId);
    }

    return fileId;
  }

  /**
   * Get a temporary file
   */
  async getTemporary(fileId: string, sessionId?: string): Promise<StoredFile | null> {
    // Check cache first
    if (this.redis && this.config.useRedisCache) {
      const cached = await this.getCachedFile(fileId, sessionId);
      if (cached) return cached;
    }

    // Retrieve based on provider
    if (this.config.provider === 'local') {
      return this.getFromLocal(fileId);
    } else if (this.config.provider === 'gcs') {
      return this.getFromGCS(fileId);
    }

    return null;
  }

  /**
   * Delete a temporary file
   */
  async deleteTemporary(fileId: string): Promise<void> {
    // Delete from storage
    if (this.config.provider === 'local') {
      await this.deleteFromLocal(fileId);
    } else if (this.config.provider === 'gcs') {
      await this.deleteFromGCS(fileId);
    }

    // Remove from cache
    if (this.redis && this.config.useRedisCache) {
      await this.removeCached(fileId);
    }
  }

  /**
   * Clean up expired files
   */
  async cleanup(): Promise<number> {
    let deletedCount = 0;

    if (this.config.provider === 'local') {
      deletedCount = await this.cleanupLocal();
    } else if (this.config.provider === 'gcs') {
      deletedCount = await this.cleanupGCS();
    }

    return deletedCount;
  }

  /**
   * Generate signed URL for download
   */
  async generateDownloadUrl(fileId: string, expiresIn: number = 3600): Promise<string> {
    if (this.config.provider === 'gcs' && this.gcsBucket) {
      const file = this.gcsBucket.file(`temp/${fileId}`);
      const [signedUrl] = await file.getSignedUrl({
        action: 'read',
        expires: Date.now() + expiresIn * 1000,
      });
      return signedUrl;
    }

    // For local storage, return a URL that points to the download endpoint
    return `/api/files/download/${fileId}`;
  }

  /**
   * Check if a file exists
   */
  async exists(fileId: string): Promise<boolean> {
    if (this.config.provider === 'local') {
      const filePath = this.getLocalFilePath(fileId);
      try {
        await fs.access(filePath);
        return true;
      } catch {
        return false;
      }
    } else if (this.config.provider === 'gcs' && this.gcsBucket) {
      const file = this.gcsBucket.file(`temp/${fileId}`);
      const [exists] = await file.exists();
      return exists;
    }

    return false;
  }

  // Private methods

  private validateFile(buffer: Buffer, mimeType: string): void {
    // Check file size
    if (buffer.length > this.config.maxFileSize) {
      throw new Error(`File size exceeds maximum allowed (${this.config.maxFileSize} bytes)`);
    }

    // Check mime type if restrictions are set
    if (this.config.allowedMimeTypes && this.config.allowedMimeTypes.length > 0) {
      if (!this.config.allowedMimeTypes.includes(mimeType)) {
        throw new Error(`File type ${mimeType} is not allowed`);
      }
    }

    // Basic security checks
    if (mimeType.includes('javascript') || mimeType.includes('executable')) {
      throw new Error('Potentially dangerous file type detected');
    }
  }

  private generateFileId(): string {
    return crypto.randomBytes(16).toString('hex');
  }

  private calculateChecksum(buffer: Buffer): string {
    return crypto.createHash('sha256').update(buffer).digest('hex');
  }

  private getLocalFilePath(fileId: string): string {
    const basePath = this.config.localPath || '/tmp/workflow-app-files';
    return path.join(basePath, 'temp', fileId);
  }

  private getLocalMetadataPath(fileId: string): string {
    const basePath = this.config.localPath || '/tmp/workflow-app-files';
    return path.join(basePath, 'temp', `${fileId}.meta.json`);
  }

  private async saveToLocal(fileId: string, buffer: Buffer, metadata: FileMetadata): Promise<void> {
    const filePath = this.getLocalFilePath(fileId);
    const metadataPath = this.getLocalMetadataPath(fileId);

    // Ensure directory exists
    await fs.mkdir(path.dirname(filePath), { recursive: true });

    // Save file and metadata
    await Promise.all([
      fs.writeFile(filePath, buffer),
      fs.writeFile(metadataPath, JSON.stringify(metadata)),
    ]);
  }

  private async getFromLocal(fileId: string): Promise<StoredFile | null> {
    const filePath = this.getLocalFilePath(fileId);
    const metadataPath = this.getLocalMetadataPath(fileId);

    try {
      const [data, metadataStr] = await Promise.all([
        fs.readFile(filePath),
        fs.readFile(metadataPath, 'utf-8'),
      ]);

      const metadata = JSON.parse(metadataStr) as FileMetadata;

      // Check if expired
      if (metadata.expiresAt && new Date(metadata.expiresAt) < new Date()) {
        await this.deleteFromLocal(fileId);
        return null;
      }

      return {
        metadata,
        data,
        url: `/api/files/download/${fileId}`,
      };
    } catch {
      return null;
    }
  }

  private async deleteFromLocal(fileId: string): Promise<void> {
    const filePath = this.getLocalFilePath(fileId);
    const metadataPath = this.getLocalMetadataPath(fileId);

    await Promise.all([
      fs.unlink(filePath).catch(() => {}),
      fs.unlink(metadataPath).catch(() => {}),
    ]);
  }

  private async cleanupLocal(): Promise<number> {
    const basePath = this.config.localPath || '/tmp/workflow-app-files';
    const tempDir = path.join(basePath, 'temp');

    let deletedCount = 0;

    try {
      const files = await fs.readdir(tempDir);

      for (const file of files) {
        if (!file.endsWith('.meta.json')) continue;

        const metadataPath = path.join(tempDir, file);
        const fileId = file.replace('.meta.json', '');

        try {
          const metadataStr = await fs.readFile(metadataPath, 'utf-8');
          const metadata = JSON.parse(metadataStr) as FileMetadata;

          // Check if expired
          if (metadata.expiresAt && new Date(metadata.expiresAt) < new Date()) {
            await this.deleteFromLocal(fileId);
            deletedCount++;
          }
        } catch {
          // Delete orphaned files
          await this.deleteFromLocal(fileId);
          deletedCount++;
        }
      }
    } catch {
      // Directory doesn't exist
    }

    return deletedCount;
  }

  private async saveToGCS(fileId: string, buffer: Buffer, metadata: FileMetadata): Promise<void> {
    if (!this.gcsBucket) throw new Error('GCS bucket not configured');

    const file = this.gcsBucket.file(`temp/${fileId}`);
    const metadataFile = this.gcsBucket.file(`temp/${fileId}.meta.json`);

    await Promise.all([
      file.save(buffer, {
        metadata: {
          contentType: metadata.mimeType,
          metadata: {
            originalName: metadata.originalName,
            uploadedBy: metadata.uploadedBy,
            expiresAt: metadata.expiresAt?.toISOString(),
          },
        },
      }),
      metadataFile.save(JSON.stringify(metadata), {
        contentType: 'application/json',
      }),
    ]);
  }

  private async getFromGCS(fileId: string): Promise<StoredFile | null> {
    if (!this.gcsBucket) throw new Error('GCS bucket not configured');

    const file = this.gcsBucket.file(`temp/${fileId}`);
    const metadataFile = this.gcsBucket.file(`temp/${fileId}.meta.json`);

    try {
      const [[fileExists], [metaExists]] = await Promise.all([
        file.exists(),
        metadataFile.exists(),
      ]);

      if (!fileExists || !metaExists) return null;

      const [[data], [metadataBuffer]] = await Promise.all([
        file.download(),
        metadataFile.download(),
      ]);

      const metadata = JSON.parse(metadataBuffer.toString()) as FileMetadata;

      // Check if expired
      if (metadata.expiresAt && new Date(metadata.expiresAt) < new Date()) {
        await this.deleteFromGCS(fileId);
        return null;
      }

      // Generate signed URL
      const [signedUrl] = await file.getSignedUrl({
        action: 'read',
        expires: Date.now() + 3600 * 1000, // 1 hour
      });

      return {
        metadata,
        data,
        url: signedUrl,
      };
    } catch {
      return null;
    }
  }

  private async deleteFromGCS(fileId: string): Promise<void> {
    if (!this.gcsBucket) throw new Error('GCS bucket not configured');

    const file = this.gcsBucket.file(`temp/${fileId}`);
    const metadataFile = this.gcsBucket.file(`temp/${fileId}.meta.json`);

    await Promise.all([
      file.delete().catch(() => {}),
      metadataFile.delete().catch(() => {}),
    ]);
  }

  private async cleanupGCS(): Promise<number> {
    if (!this.gcsBucket) throw new Error('GCS bucket not configured');

    let deletedCount = 0;
    const [files] = await this.gcsBucket.getFiles({
      prefix: 'temp/',
    });

    const now = new Date();
    const metadataFiles = files.filter((file: any) => file.name.endsWith('.meta.json'));

    for (const metadataFile of metadataFiles) {
      try {
        const [content] = await metadataFile.download();
        const metadata = JSON.parse(content.toString()) as FileMetadata;

        // Check if expired
        if (metadata.expiresAt && new Date(metadata.expiresAt) < now) {
          const fileId = metadataFile.name.replace('temp/', '').replace('.meta.json', '');
          await this.deleteFromGCS(fileId);
          deletedCount++;
        }
      } catch {
        // Delete corrupted metadata
        await metadataFile.delete().catch(() => {});
        deletedCount++;
      }
    }

    return deletedCount;
  }

  private async cacheMetadata(fileId: string, metadata: FileMetadata, sessionId: string): Promise<void> {
    if (!this.redis) return;

    const key = `file:${fileId}`;
    const sessionKey = `session:${sessionId}:files`;

    await Promise.all([
      // Store metadata
      this.redis.set(key, JSON.stringify(metadata), 'EX', this.config.ttl),
      // Add to session file list
      this.redis.sadd(sessionKey, fileId),
      this.redis.expire(sessionKey, this.config.ttl),
    ]);
  }

  private async getCachedFile(fileId: string, sessionId?: string): Promise<StoredFile | null> {
    if (!this.redis) return null;

    const key = `file:${fileId}`;

    // Check session access if provided
    if (sessionId) {
      const sessionKey = `session:${sessionId}:files`;
      const hasAccess = await this.redis.sismember(sessionKey, fileId);
      if (!hasAccess) return null;
    }

    const metadataStr = await this.redis.get(key);
    if (!metadataStr) return null;

    const metadata = JSON.parse(metadataStr) as FileMetadata;

    // Get actual file data from storage
    if (this.config.provider === 'local') {
      const filePath = this.getLocalFilePath(fileId);
      try {
        const data = await fs.readFile(filePath);
        return {
          metadata,
          data,
          url: `/api/files/download/${fileId}`,
        };
      } catch {
        return null;
      }
    } else if (this.config.provider === 'gcs' && this.gcsBucket) {
      const file = this.gcsBucket.file(`temp/${fileId}`);
      try {
        const [data] = await file.download();
        const [signedUrl] = await file.getSignedUrl({
          action: 'read',
          expires: Date.now() + 3600 * 1000,
        });
        return {
          metadata,
          data,
          url: signedUrl,
        };
      } catch {
        return null;
      }
    }

    return null;
  }

  private async removeCached(fileId: string): Promise<void> {
    if (!this.redis) return;

    const key = `file:${fileId}`;
    await this.redis.del(key);

    // Remove from all session lists
    const sessionKeys = await this.redis.keys('session:*:files');
    for (const sessionKey of sessionKeys) {
      await this.redis.srem(sessionKey, fileId);
    }
  }
}