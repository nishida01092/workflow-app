import { BaseUnifiedNode } from '@workflow-app/node-core';
import type {
  DynamicNodeMetadata,
  NodeContext,
  NodeInput,
  NodeExecutionResult,
  NodeAction,
  NodeParameter,
} from '@workflow-app/node-core';
import { NodeError } from '@workflow-app/node-core';
import archiver from 'archiver';
import type {
  UploadConfig,
  UploadResult,
  UploadedFile,
  CameraConfig,
  CaptureResult,
  ClipboardConfig,
  PasteResult,
  DownloadConfig,
  DownloadResult,
  ZipConfig,
  ZipResult,
  PreviewConfig,
  PreviewResult,
  UserFilesErrorCode,
} from './types';

export class UserFilesNode extends BaseUnifiedNode {
  constructor() {
    const actions: NodeAction[] = [
      // Input Actions
      {
        id: 'upload-files',
        label: 'ファイルをアップロード',
        description: 'ユーザーがブラウザからファイルをアップロード',
        icon: '📤',
        category: 'input',
        mode: 'input',
        availability: {
          requiresInput: false,
          canBeFirst: true,
          canOutput: true,
          requiresUserInteraction: true,
        },
        parameters: [
          {
            id: 'multiple',
            name: '複数ファイル',
            type: 'boolean',
            defaultValue: false,
            description: '複数ファイルの選択を許可',
          },
          {
            id: 'accept',
            name: '受付ファイルタイプ',
            type: 'string',
            description: '受け付けるファイルタイプ（例: image/*, .pdf）',
          },
          {
            id: 'maxFileSize',
            name: '最大ファイルサイズ',
            type: 'number',
            defaultValue: 50,
            description: '最大ファイルサイズ（MB）',
          },
          {
            id: 'maxFiles',
            name: '最大ファイル数',
            type: 'number',
            defaultValue: 10,
            description: '最大ファイル数',
          },
          {
            id: 'autoStart',
            name: '自動開始',
            type: 'boolean',
            defaultValue: false,
            description: '選択後自動的にワークフローを開始',
          },
        ],
      },
      {
        id: 'capture-camera',
        label: 'カメラで撮影',
        description: 'ブラウザのカメラAPIを使用して画像を撮影',
        icon: '📷',
        category: 'input',
        mode: 'input',
        availability: {
          requiresInput: false,
          canBeFirst: true,
          canOutput: true,
          requiresUserInteraction: true,
        },
        parameters: [
          {
            id: 'facingMode',
            name: 'カメラの向き',
            type: 'select',
            options: [
              { label: '前面カメラ', value: 'user' },
              { label: '背面カメラ', value: 'environment' },
            ],
            defaultValue: 'environment',
            description: 'カメラの向き',
          },
          {
            id: 'quality',
            name: '画像品質',
            type: 'number',
            defaultValue: 0.9,
            min: 0,
            max: 1,
            step: 0.1,
            description: '画像品質（0-1）',
          },
          {
            id: 'format',
            name: '画像フォーマット',
            type: 'select',
            options: [
              { label: 'JPEG', value: 'jpeg' },
              { label: 'PNG', value: 'png' },
              { label: 'WebP', value: 'webp' },
            ],
            defaultValue: 'jpeg',
            description: '画像フォーマット',
          },
          {
            id: 'maxWidth',
            name: '最大幅',
            type: 'number',
            defaultValue: 1920,
            description: '最大幅（ピクセル）',
          },
          {
            id: 'maxHeight',
            name: '最大高さ',
            type: 'number',
            defaultValue: 1080,
            description: '最大高さ（ピクセル）',
          },
        ],
      },
      {
        id: 'paste-clipboard',
        label: 'クリップボードから貼り付け',
        description: 'クリップボードから画像やテキストを貼り付け',
        icon: '📋',
        category: 'input',
        mode: 'input',
        availability: {
          requiresInput: false,
          canBeFirst: true,
          canOutput: true,
          requiresUserInteraction: true,
        },
        parameters: [
          {
            id: 'acceptTypes',
            name: '受付データタイプ',
            type: 'array',
            defaultValue: ['image', 'text'],
            description: '受け付けるデータタイプ',
          },
          {
            id: 'autoDetect',
            name: '自動判定',
            type: 'boolean',
            defaultValue: true,
            description: 'データタイプを自動判定',
          },
        ],
      },
      // Output Actions
      {
        id: 'download-file',
        label: 'ファイルをダウンロード',
        description: '処理済みファイルをユーザーのPCにダウンロード',
        icon: '📥',
        category: 'output',
        mode: 'output',
        availability: {
          requiresInput: true,
          canBeFirst: false,
          canOutput: true,
          requiresUserInteraction: true,
        },
        parameters: [
          {
            id: 'filename',
            name: 'ファイル名',
            type: 'string',
            required: true,
            description: 'ダウンロードファイル名',
          },
          {
            id: 'autoDownload',
            name: '自動ダウンロード',
            type: 'boolean',
            defaultValue: false,
            description: '自動ダウンロード開始',
          },
          {
            id: 'showPreview',
            name: 'プレビュー表示',
            type: 'boolean',
            defaultValue: true,
            description: 'ダウンロード前にプレビュー表示',
          },
          {
            id: 'compression',
            name: '圧縮形式',
            type: 'select',
            options: [
              { label: '圧縮なし', value: 'none' },
              { label: 'ZIP', value: 'zip' },
              { label: 'GZIP', value: 'gzip' },
            ],
            defaultValue: 'none',
            description: '圧縮形式',
          },
        ],
      },
      {
        id: 'download-zip',
        label: '複数ファイルをZIPダウンロード',
        description: '複数のファイルをZIPアーカイブとしてダウンロード',
        icon: '🗜️',
        category: 'output',
        mode: 'output',
        availability: {
          requiresInput: true,
          canBeFirst: false,
          canOutput: true,
          requiresUserInteraction: true,
        },
        parameters: [
          {
            id: 'archiveName',
            name: 'アーカイブ名',
            type: 'string',
            required: true,
            description: 'ZIPファイル名',
          },
          {
            id: 'compressionLevel',
            name: '圧縮レベル',
            type: 'number',
            defaultValue: 5,
            min: 0,
            max: 9,
            description: '圧縮レベル（0-9）',
          },
          {
            id: 'includeMetadata',
            name: 'メタデータを含める',
            type: 'boolean',
            defaultValue: false,
            description: 'メタデータファイルを含める',
          },
        ],
      },
      // Display Actions
      {
        id: 'preview-file',
        label: 'ファイルをプレビュー',
        description: 'ファイルをブラウザ内でプレビュー表示',
        icon: '👁️',
        category: 'display',
        mode: 'transform',
        availability: {
          requiresInput: true,
          canBeFirst: false,
          canOutput: true,
          requiresUserInteraction: true,
        },
        parameters: [
          {
            id: 'displayMode',
            name: '表示モード',
            type: 'select',
            options: [
              { label: 'インライン', value: 'inline' },
              { label: 'モーダル', value: 'modal' },
              { label: '新しいタブ', value: 'new-tab' },
            ],
            defaultValue: 'modal',
            description: '表示モード',
          },
          {
            id: 'maxPreviewSize',
            name: '最大プレビューサイズ',
            type: 'number',
            defaultValue: 10,
            description: 'プレビュー最大サイズ（MB）',
          },
          {
            id: 'enableZoom',
            name: 'ズーム機能',
            type: 'boolean',
            defaultValue: true,
            description: 'ズーム機能を有効化',
          },
          {
            id: 'enableDownload',
            name: 'ダウンロード許可',
            type: 'boolean',
            defaultValue: true,
            description: 'プレビューからダウンロード可能',
          },
        ],
      },
    ];

    const metadata: DynamicNodeMetadata = {
      id: 'user-files',
      name: 'User Files',
      description: 'ブラウザからのファイルアップロード・ダウンロード',
      version: '1.0.0',
      category: 'io',
      icon: '📤',
      actions,
      supportedModes: ['input', 'output', 'transform'],
      defaultMode: 'input',
      portConfigurations: {
        input: {
          inputs: [],
          outputs: [
            { id: 'files', name: 'Uploaded Files', type: 'array' },
            { id: 'metadata', name: 'File Metadata', type: 'object' },
          ],
        },
        output: {
          inputs: [
            { id: 'data', name: 'File Data', type: 'buffer', required: true },
            { id: 'config', name: 'Download Config', type: 'object', required: true },
          ],
          outputs: [
            { id: 'result', name: 'Download Result', type: 'object' },
          ],
        },
        transform: {
          inputs: [
            { id: 'file', name: 'File to Preview', type: 'buffer', required: true },
            { id: 'config', name: 'Preview Config', type: 'object' },
          ],
          outputs: [
            { id: 'result', name: 'Preview Result', type: 'object' },
            { id: 'file', name: 'Original File', type: 'buffer' },
          ],
        },
      },
      commonParameters: [
        {
          id: 'sessionId',
          name: 'Session ID',
          type: 'string',
          description: 'User session identifier',
          required: false,
        },
      ],
      requiresUserInteraction: true,
      browserOnly: false, // Can run on server but requires browser interaction
    };

    super(metadata);
  }

  protected async executeInput(
    inputs: NodeInput,
    context: NodeContext
  ): Promise<NodeExecutionResult> {
    const action = this.getParameter('action') as string;
    
    switch (action) {
      case 'upload-files':
        return this.handleFileUpload(inputs, context);
      case 'capture-camera':
        return this.handleCameraCapture(inputs, context);
      case 'paste-clipboard':
        return this.handleClipboardPaste(inputs, context);
      default:
        throw new NodeError(`Unknown input action: ${action}`, context.nodeId);
    }
  }

  protected async executeOutput(
    inputs: NodeInput,
    context: NodeContext
  ): Promise<NodeExecutionResult> {
    const action = this.getParameter('action') as string;
    
    switch (action) {
      case 'download-file':
        return this.handleFileDownload(inputs, context);
      case 'download-zip':
        return this.handleZipDownload(inputs, context);
      default:
        throw new NodeError(`Unknown output action: ${action}`, context.nodeId);
    }
  }

  protected async executeTransform(
    inputs: NodeInput,
    context: NodeContext
  ): Promise<NodeExecutionResult> {
    const action = this.getParameter('action') as string;
    
    if (action === 'preview-file') {
      return this.handleFilePreview(inputs, context);
    }
    
    throw new NodeError(`Unknown transform action: ${action}`, context.nodeId);
  }

  private async handleFileUpload(
    inputs: NodeInput,
    context: NodeContext
  ): Promise<NodeExecutionResult> {
    const config = this.getUploadConfig();
    
    // This will be called from the browser with uploaded file data
    // The actual file upload UI is handled on the frontend
    // This method processes the uploaded files received from the browser
    
    // For now, return a placeholder result
    // Actual implementation will involve:
    // 1. Receiving multipart form data from browser
    // 2. Parsing and validating files
    // 3. Storing temporarily
    // 4. Returning file metadata
    
    const result: UploadResult = {
      files: [],
      totalSize: 0,
      uploadedAt: new Date(),
    };
    
    return {
      outputs: {
        files: result.files,
        metadata: result,
      },
    };
  }

  private async handleCameraCapture(
    inputs: NodeInput,
    context: NodeContext
  ): Promise<NodeExecutionResult> {
    const config = this.getCameraConfig();
    
    // Camera capture is handled in the browser
    // This method processes the captured image data
    
    // Placeholder for actual implementation
    const result: CaptureResult = {
      image: {
        data: Buffer.alloc(0),
        format: config.format || 'jpeg',
        width: 0,
        height: 0,
        size: 0,
      },
      capturedAt: new Date(),
      metadata: {
        facingMode: config.facingMode || 'environment',
      },
    };
    
    return {
      outputs: {
        image: result.image,
        metadata: result,
      },
    };
  }

  private async handleClipboardPaste(
    inputs: NodeInput,
    context: NodeContext
  ): Promise<NodeExecutionResult> {
    const config = this.getClipboardConfig();
    
    // Clipboard paste is handled in the browser
    // This method processes the pasted content
    
    // Placeholder for actual implementation
    const result: PasteResult = {
      content: {
        type: 'text',
        data: '',
        size: 0,
      },
      pastedAt: new Date(),
    };
    
    return {
      outputs: {
        content: result.content,
        metadata: result,
      },
    };
  }

  private async handleFileDownload(
    inputs: NodeInput,
    context: NodeContext
  ): Promise<NodeExecutionResult> {
    const data = inputs.data as Buffer;
    const config = inputs.config as DownloadConfig;
    
    if (!data) {
      throw new NodeError('File data is required for download', context.nodeId);
    }
    if (!config || !config.filename) {
      throw new NodeError('Download config with filename is required', context.nodeId);
    }
    
    // Prepare file for download
    // Actual browser download is triggered on the frontend
    
    const result: DownloadResult = {
      downloaded: false, // Will be updated when download completes
      filename: config.filename,
      size: data.length,
    };
    
    return {
      outputs: {
        result,
      },
    };
  }

  private async handleZipDownload(
    inputs: NodeInput,
    context: NodeContext
  ): Promise<NodeExecutionResult> {
    const files = inputs.files as Array<{ name: string; data: Buffer }>;
    const config = inputs.config as ZipConfig;
    
    if (!files || files.length === 0) {
      throw new NodeError('Files are required for ZIP download', context.nodeId);
    }
    if (!config || !config.archiveName) {
      throw new NodeError('ZIP config with archive name is required', context.nodeId);
    }
    
    // Create ZIP archive
    const archive = archiver('zip', {
      zlib: { level: config.compressionLevel || 5 },
    });
    
    const chunks: Buffer[] = [];
    
    archive.on('data', (chunk) => chunks.push(chunk));
    
    // Add files to archive
    for (const file of files) {
      archive.append(file.data, { name: file.name });
    }
    
    // Add metadata if requested
    if (config.includeMetadata) {
      const metadata = {
        created: new Date().toISOString(),
        fileCount: files.length,
        files: files.map(f => ({ name: f.name, size: f.data.length })),
      };
      archive.append(JSON.stringify(metadata, null, 2), { name: 'metadata.json' });
    }
    
    await archive.finalize();
    
    const zipBuffer = Buffer.concat(chunks);
    
    const result: ZipResult = {
      archiveName: config.archiveName,
      fileCount: files.length,
      totalSize: files.reduce((sum, f) => sum + f.data.length, 0),
      compressedSize: zipBuffer.length,
    };
    
    return {
      outputs: {
        data: zipBuffer,
        result,
      },
    };
  }

  private async handleFilePreview(
    inputs: NodeInput,
    context: NodeContext
  ): Promise<NodeExecutionResult> {
    const file = inputs.file as Buffer;
    const config = (inputs.config || {}) as PreviewConfig;
    
    if (!file) {
      throw new NodeError('File is required for preview', context.nodeId);
    }
    
    // Check file size limit
    const maxSize = (config.maxPreviewSize || 10) * 1024 * 1024;
    if (file.length > maxSize) {
      throw new NodeError(
        `File too large for preview (max ${config.maxPreviewSize}MB)`,
        context.nodeId
      );
    }
    
    // Preview is handled in the browser
    // This method prepares the file for preview
    
    const result: PreviewResult = {
      previewed: false, // Will be updated when preview is shown
      fileType: 'unknown',
      viewerType: config.displayMode || 'modal',
    };
    
    return {
      outputs: {
        result,
        file, // Pass through original file
      },
    };
  }

  private getUploadConfig(): UploadConfig {
    return {
      multiple: this.getParameter('multiple') as boolean,
      accept: this.getParameter('accept') as string,
      maxFileSize: this.getParameter('maxFileSize') as number,
      maxFiles: this.getParameter('maxFiles') as number,
      autoStart: this.getParameter('autoStart') as boolean,
    };
  }

  private getCameraConfig(): CameraConfig {
    return {
      facingMode: this.getParameter('facingMode') as 'user' | 'environment',
      quality: this.getParameter('quality') as number,
      format: this.getParameter('format') as 'jpeg' | 'png' | 'webp',
      maxWidth: this.getParameter('maxWidth') as number,
      maxHeight: this.getParameter('maxHeight') as number,
    };
  }

  private getClipboardConfig(): ClipboardConfig {
    return {
      acceptTypes: this.getParameter('acceptTypes') as Array<'image' | 'text' | 'html'>,
      autoDetect: this.getParameter('autoDetect') as boolean,
    };
  }
}