import React, { useState, useCallback, useRef } from 'react';
import { 
  Card, 
  CardBody, 
  Button, 
  Progress, 
  Chip,
  cn,
} from '@heroui/react';
import { 
  CloudUpload, 
  FileText,
  X,
  CheckCircle,
} from 'lucide-react';
// import { formatBytes } from '@/lib/utils';
// import { useMutation } from '@tanstack/react-query';
// import { apiClient } from '@/lib/api-client';
// import type { UploadedFile, UploadConfig, UploadProgress } from '@workflow-app/node-user-files';

// Temporary type definitions and helpers
type UploadedFile = {
  id: string;
  name: string;
  size: number;
  type: string;
  url: string;
};

type UploadConfig = {
  multiple?: boolean;
  accept?: string;
  maxFileSize?: number;
  maxFiles?: number;
  autoStart?: boolean;
};

type UploadProgress = {
  loaded: number;
  total: number;
  percent: number;
};

const formatBytes = (bytes: number): string => {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
};

interface FileUploadComponentProps {
  nodeId: string;
  config: UploadConfig;
  onUploadComplete: (files: UploadedFile[]) => void;
  onError?: (error: Error) => void;
}

interface FileWithProgress {
  file: File;
  id: string;
  progress: number;
  status: 'pending' | 'uploading' | 'completed' | 'error';
  error?: string;
  uploadedFile?: UploadedFile;
}

export const FileUploadComponent: React.FC<FileUploadComponentProps> = ({
  nodeId,
  config,
  onUploadComplete,
  onError,
}) => {
  const [files, setFiles] = useState<FileWithProgress[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const sessionIdRef = useRef<string>(crypto.randomUUID());

  // Simple upload mutation replacement
  const [isUploading, setIsUploading] = useState(false);
  
  const performUpload = useCallback(async (formData: FormData) => {
    setIsUploading(true);
    try {
      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3100';
      const response = await fetch(`${apiUrl}/api/v1/user-files/upload`, {
        method: 'POST',
        headers: {
          'X-Session-Id': sessionIdRef.current,
        },
        body: formData,
      });

      if (!response.ok) {
        throw new Error('Upload failed');
      }

      const data = await response.json();
      
      // Update file statuses
      const uploadedFiles = data.files as UploadedFile[];
      
      setFiles(prev => prev.map(f => ({
        ...f,
        status: 'completed',
        progress: 100,
        uploadedFile: uploadedFiles.find(uf => uf.name === f.file.name),
      })));

      // Notify parent component
      onUploadComplete(uploadedFiles);
    } catch (error) {
      console.error('Upload error:', error);
      
      setFiles(prev => prev.map(f => ({
        ...f,
        status: 'error',
        error: error instanceof Error ? error.message : 'Upload failed',
      })));

      onError?.(error instanceof Error ? error : new Error('Upload failed'));
    } finally {
      setIsUploading(false);
    }
  }, [onUploadComplete, onError]);

  // Handle file selection
  const handleFileSelect = useCallback((selectedFiles: FileList) => {
    const validFiles: File[] = [];
    const errors: string[] = [];

    // Validate files
    Array.from(selectedFiles).forEach(file => {
      // Check file count
      if (config.maxFiles && validFiles.length >= config.maxFiles) {
        errors.push(`Maximum ${config.maxFiles} files allowed`);
        return;
      }

      // Check file size
      const maxSizeBytes = (config.maxFileSize || 50) * 1024 * 1024;
      if (file.size > maxSizeBytes) {
        errors.push(`${file.name} exceeds maximum size of ${config.maxFileSize}MB`);
        return;
      }

      // Check file type
      if (config.accept) {
        const acceptPatterns = config.accept.split(',').map(p => p.trim());
        const isAccepted = acceptPatterns.some(pattern => {
          if (pattern.startsWith('.')) {
            return file.name.toLowerCase().endsWith(pattern.toLowerCase());
          }
          if (pattern.includes('*')) {
            const [type] = pattern.split('/');
            return file.type.startsWith(type);
          }
          return file.type === pattern;
        });

        if (!isAccepted) {
          errors.push(`${file.name} is not an accepted file type`);
          return;
        }
      }

      validFiles.push(file);
    });

    // Add valid files to state
    const newFiles: FileWithProgress[] = validFiles.map(file => ({
      file,
      id: crypto.randomUUID(),
      progress: 0,
      status: 'pending',
    }));

    setFiles(prev => [...prev, ...newFiles]);

    // Show errors if any
    if (errors.length > 0) {
      console.error('File validation errors:', errors);
    }

    // Auto-start upload if configured
    if (config.autoStart && validFiles.length > 0) {
      startUpload(newFiles);
    }
  }, [config]);

  // Upload files (using startUpload name to avoid conflict)
  const startUpload = useCallback((filesToUpload: FileWithProgress[]) => {
    const formData = new FormData();

    filesToUpload.forEach(({ file }) => {
      formData.append('files', file);
    });

    // Update status to uploading
    setFiles(prev => prev.map(f => 
      filesToUpload.some(ftf => ftf.id === f.id)
        ? { ...f, status: 'uploading' as const }
        : f
    ));

    performUpload(formData);
  }, [performUpload]);

  // Handle drag events
  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    // Check if we're leaving the drop zone entirely
    const rect = e.currentTarget.getBoundingClientRect();
    if (
      e.clientX <= rect.left ||
      e.clientX >= rect.right ||
      e.clientY <= rect.top ||
      e.clientY >= rect.bottom
    ) {
      setIsDragging(false);
    }
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const droppedFiles = e.dataTransfer.files;
    if (droppedFiles.length > 0) {
      handleFileSelect(droppedFiles);
    }
  }, [handleFileSelect]);

  // Handle click to select
  const handleClick = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  // Handle file input change
  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = e.target.files;
    if (selectedFiles && selectedFiles.length > 0) {
      handleFileSelect(selectedFiles);
    }
    
    // Reset input value to allow re-selecting the same file
    e.target.value = '';
  }, [handleFileSelect]);

  // Remove file
  const removeFile = useCallback((fileId: string) => {
    setFiles(prev => prev.filter(f => f.id !== fileId));
  }, []);

  // Start manual upload
  const startManualUpload = useCallback(() => {
    const pendingFiles = files.filter(f => f.status === 'pending');
    if (pendingFiles.length > 0) {
      startUpload(pendingFiles);
    }
  }, [files, startUpload]);

  // Clear all
  const clearAll = useCallback(() => {
    setFiles([]);
  }, []);

  return (
    <div className="space-y-4">
      {/* Drop Zone */}
      <Card
        className={cn(
          'border-2 border-dashed transition-all cursor-pointer',
          isDragging 
            ? 'border-primary bg-primary/10 scale-[1.02]' 
            : 'border-default-300 hover:border-default-400'
        )}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        onClick={handleClick}
      >
        <CardBody className="p-12 text-center">
          <CloudUpload className="w-16 h-16 mx-auto mb-4 text-default-400" />
          <p className="text-lg font-medium mb-2">
            {isDragging ? 'ファイルをドロップ' : 'クリックまたはドラッグ＆ドロップ'}
          </p>
          <p className="text-sm text-default-500">
            {config.accept ? `対応形式: ${config.accept}` : 'すべてのファイル形式に対応'}
          </p>
          <p className="text-sm text-default-500">
            最大サイズ: {config.maxFileSize || 50}MB
            {config.maxFiles && ` / 最大${config.maxFiles}ファイル`}
          </p>
        </CardBody>
      </Card>

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        multiple={config.multiple}
        accept={config.accept}
        onChange={handleInputChange}
      />

      {/* File List */}
      {files.length > 0 && (
        <Card>
          <CardBody className="space-y-3">
            {files.map((file) => (
              <div
                key={file.id}
                className="flex items-center gap-3 p-3 rounded-lg bg-default-100"
              >
                {/* File Icon */}
                <FileText className="w-8 h-8 text-default-400 flex-shrink-0" />
                
                {/* File Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-medium truncate">{file.file.name}</p>
                    <span className="text-sm text-default-500">
                      {formatBytes(file.file.size)}
                    </span>
                  </div>
                  
                  {/* Progress Bar */}
                  {file.status === 'uploading' && (
                    <Progress
                      value={file.progress}
                      className="mt-2"
                      size="sm"
                      color="primary"
                    />
                  )}
                  
                  {/* Error Message */}
                  {file.status === 'error' && file.error && (
                    <p className="text-sm text-danger mt-1">{file.error}</p>
                  )}
                </div>

                {/* Status Indicator */}
                <div className="flex items-center gap-2">
                  {file.status === 'completed' && (
                    <CheckCircle className="w-5 h-5 text-success" />
                  )}
                  {file.status === 'pending' && (
                    <Chip size="sm" color="default">待機中</Chip>
                  )}
                  {file.status === 'uploading' && (
                    <Chip size="sm" color="primary">アップロード中</Chip>
                  )}
                  {file.status === 'error' && (
                    <Chip size="sm" color="danger">エラー</Chip>
                  )}
                  
                  {/* Remove Button */}
                  {file.status !== 'uploading' && (
                    <Button
                      isIconOnly
                      size="sm"
                      variant="light"
                      onPress={() => removeFile(file.id)}
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
            
            {/* Actions */}
            <div className="flex justify-between items-center pt-3 border-t">
              <p className="text-sm text-default-500">
                {files.filter(f => f.status === 'completed').length} / {files.length} ファイル完了
              </p>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="flat"
                  onPress={clearAll}
                  isDisabled={isUploading}
                >
                  クリア
                </Button>
                {!config.autoStart && files.some(f => f.status === 'pending') && (
                  <Button
                    size="sm"
                    color="primary"
                    onPress={startManualUpload}
                    isLoading={isUploading}
                  >
                    アップロード開始
                  </Button>
                )}
              </div>
            </div>
          </CardBody>
        </Card>
      )}
    </div>
  );
};