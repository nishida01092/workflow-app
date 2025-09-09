import type { WorkflowExecutionContext, NodeExecutionResult } from '../types';
import { Storage } from '@google-cloud/storage';
import { createHash } from 'crypto';

export class UserFilesHandler {
  private storage: Storage;
  private bucket: any;
  private tempBucketName: string;

  constructor() {
    this.storage = new Storage();
    this.tempBucketName = process.env['GCS_TEMP_BUCKET'] || 'workflow-app-temp-files';
    this.bucket = this.storage.bucket(this.tempBucketName);
  }

  /**
   * Handle User Files node execution in worker
   */
  async execute(
    node: any,
    inputs: Record<string, any>,
    context: WorkflowExecutionContext
  ): Promise<NodeExecutionResult> {
    const mode = node.config?.mode || 'input';

    switch (mode) {
      case 'input':
        return this.handleInput(node, inputs, context);
      case 'output':
        return this.handleOutput(node, inputs, context);
      case 'transform':
        return this.handleTransform(node, inputs, context);
      default:
        throw new Error(`Unknown mode: ${mode}`);
    }
  }

  /**
   * Handle input mode (file upload)
   * Files are already uploaded via API, this retrieves them
   */
  private async handleInput(
    _node: any,
    inputs: Record<string, any>,
    context: WorkflowExecutionContext
  ): Promise<NodeExecutionResult> {
    const fileIds = inputs['fileIds'] as string[];
    
    if (!fileIds || fileIds.length === 0) {
      throw new Error('No file IDs provided');
    }

    const files = [];
    
    for (const fileId of fileIds) {
      const file = await this.getTemporaryFile(fileId, context.sessionId);
      if (file) {
        files.push(file);
      }
    }

    return {
      success: true,
      output: {
        files,
        totalSize: files.reduce((sum, f) => sum + f.size, 0),
        count: files.length,
      },
      metadata: {
        processingTime: Date.now() - (context.startTime || 0),
        filesProcessed: files.length,
      },
    };
  }

  /**
   * Handle output mode (file download preparation)
   */
  private async handleOutput(
    node: any,
    inputs: Record<string, any>,
    context: WorkflowExecutionContext
  ): Promise<NodeExecutionResult> {
    const data = inputs['data'] as Buffer;
    const filename = node.config.filename || 'output.dat';
    const mimeType = node.config.mimeType || 'application/octet-stream';
    
    if (!data) {
      throw new Error('No data provided for download');
    }

    // Save file temporarily
    const fileId = await this.saveTemporaryFile(
      data,
      filename,
      mimeType,
      context.workflowId,
      context.sessionId
    );

    // Generate signed URL for download
    const downloadUrl = await this.generateDownloadUrl(fileId);

    return {
      success: true,
      output: {
        fileId,
        filename,
        size: data.length,
        mimeType,
        downloadUrl,
      },
      metadata: {
        processingTime: Date.now() - (context.startTime || 0),
      },
    };
  }

  /**
   * Handle transform mode (file preview)
   */
  private async handleTransform(
    node: any,
    inputs: Record<string, any>,
    context: WorkflowExecutionContext
  ): Promise<NodeExecutionResult> {
    const file = inputs['file'] as Buffer;
    const mimeType = inputs['mimeType'] as string;
    
    if (!file) {
      throw new Error('No file provided for preview');
    }

    // Check if file type is previewable
    const previewableMimeTypes = [
      'image/jpeg',
      'image/png',
      'image/gif',
      'image/webp',
      'image/svg+xml',
      'video/mp4',
      'video/webm',
      'audio/mpeg',
      'audio/wav',
      'audio/ogg',
      'application/pdf',
      'text/plain',
      'text/html',
      'application/json',
      'text/csv',
    ];

    const isPreviewable = previewableMimeTypes.some(type => 
      mimeType.startsWith(type.split('/')[0] + '/')
    );

    if (!isPreviewable) {
      throw new Error(`File type ${mimeType} is not previewable`);
    }

    // For images, we might want to generate thumbnails
    let previewData = file;
    let previewMimeType = mimeType;

    if (mimeType.startsWith('image/') && node.config.generateThumbnail) {
      // Use Sharp to generate thumbnail
      const sharp = await import('sharp');
      previewData = await sharp.default(file)
        .resize(node.config.thumbnailSize || 300, null, {
          fit: 'inside',
          withoutEnlargement: true,
        })
        .toBuffer();
    }

    // Save preview temporarily
    const previewId = await this.saveTemporaryFile(
      previewData,
      'preview',
      previewMimeType,
      context.workflowId,
      context.sessionId
    );

    const previewUrl = await this.generateDownloadUrl(previewId);

    return {
      success: true,
      output: {
        previewId,
        previewUrl,
        originalSize: file.length,
        previewSize: previewData.length,
        mimeType: previewMimeType,
      },
      metadata: {
        processingTime: Date.now() - (context.startTime || 0),
      },
    };
  }

  /**
   * Get temporary file from storage
   */
  private async getTemporaryFile(
    fileId: string,
    sessionId?: string
  ): Promise<any> {
    const filePath = `temp/${sessionId}/${fileId}`;
    const file = this.bucket.file(filePath);

    try {
      const [exists] = await file.exists();
      if (!exists) return null;

      const [metadata] = await file.getMetadata();
      const [data] = await file.download();

      return {
        id: fileId,
        data,
        metadata: {
          name: metadata.metadata?.originalName || fileId,
          size: parseInt(metadata.size),
          mimeType: metadata.contentType,
          uploadedAt: metadata.timeCreated,
        },
      };
    } catch (error) {
      console.error('Failed to get temporary file:', error);
      return null;
    }
  }

  /**
   * Save temporary file to storage
   */
  private async saveTemporaryFile(
    data: Buffer,
    filename: string,
    mimeType: string,
    workflowId: string,
    sessionId?: string
  ): Promise<string> {
    const fileId = this.generateFileId();
    const filePath = `temp/${sessionId || workflowId}/${fileId}`;
    const file = this.bucket.file(filePath);

    await file.save(data, {
      metadata: {
        contentType: mimeType,
        metadata: {
          originalName: filename,
          workflowId,
          sessionId,
          expiresAt: new Date(Date.now() + 3600 * 1000).toISOString(), // 1 hour
        },
      },
    });

    return fileId;
  }

  /**
   * Generate signed URL for download
   */
  private async generateDownloadUrl(fileId: string): Promise<string> {
    const file = this.bucket.file(`temp/${fileId}`);
    
    const [signedUrl] = await file.getSignedUrl({
      version: 'v4',
      action: 'read',
      expires: Date.now() + 3600 * 1000, // 1 hour
    });

    return signedUrl;
  }

  /**
   * Generate unique file ID
   */
  private generateFileId(): string {
    return createHash('sha256')
      .update(Date.now().toString())
      .update(Math.random().toString())
      .digest('hex')
      .substring(0, 32);
  }

  /**
   * Clean up expired temporary files
   */
  async cleanup(): Promise<number> {
    let deletedCount = 0;
    
    try {
      const [files] = await this.bucket.getFiles({
        prefix: 'temp/',
      });

      const now = new Date();
      
      for (const file of files) {
        const [metadata] = await file.getMetadata();
        const expiresAt = metadata.metadata?.expiresAt;
        
        if (expiresAt && new Date(expiresAt) < now) {
          await file.delete();
          deletedCount++;
        }
      }
    } catch (error) {
      console.error('Cleanup error:', error);
    }

    return deletedCount;
  }
}