import React, { useState, useEffect, useCallback } from 'react';
import { 
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  Button,
  Card,
  CardBody,
  Chip,
  cn,
} from '@heroui/react';
import { 
  DocumentIcon,
  PhotoIcon,
  FilmIcon,
  MusicalNoteIcon,
  DocumentTextIcon,
  XMarkIcon,
  ArrowDownTrayIcon,
  MagnifyingGlassPlusIcon,
  MagnifyingGlassMinusIcon,
} from '@heroicons/react/24/outline';
import { formatBytes } from '@/lib/utils';
import type { PreviewConfig } from '@workflow-app/node-user-files';

interface FilePreviewComponentProps {
  nodeId: string;
  file: {
    id: string;
    name: string;
    size: number;
    type: string;
    url?: string;
    data?: Buffer;
  };
  config: PreviewConfig;
  onClose?: () => void;
  onDownload?: () => void;
}

export const FilePreviewComponent: React.FC<FilePreviewComponentProps> = ({
  nodeId,
  file,
  config,
  onClose,
  onDownload,
}) => {
  const [isOpen, setIsOpen] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewType, setPreviewType] = useState<'image' | 'video' | 'audio' | 'pdf' | 'text' | 'unsupported'>('unsupported');

  // Determine preview type based on MIME type
  useEffect(() => {
    const mimeType = file.type.toLowerCase();
    
    if (mimeType.startsWith('image/')) {
      setPreviewType('image');
    } else if (mimeType.startsWith('video/')) {
      setPreviewType('video');
    } else if (mimeType.startsWith('audio/')) {
      setPreviewType('audio');
    } else if (mimeType === 'application/pdf') {
      setPreviewType('pdf');
    } else if (
      mimeType.startsWith('text/') ||
      mimeType === 'application/json' ||
      mimeType === 'application/xml'
    ) {
      setPreviewType('text');
    } else {
      setPreviewType('unsupported');
    }
  }, [file.type]);

  // Generate preview URL
  useEffect(() => {
    if (file.url) {
      setPreviewUrl(file.url);
    } else if (file.data) {
      // Convert buffer to blob URL
      const blob = new Blob([file.data], { type: file.type });
      const url = URL.createObjectURL(blob);
      setPreviewUrl(url);
      
      // Cleanup
      return () => {
        URL.revokeObjectURL(url);
      };
    } else {
      // Fetch from API
      setPreviewUrl(`/api/user-files/preview/${file.id}`);
    }
  }, [file]);

  // Handle zoom
  const handleZoomIn = useCallback(() => {
    setZoom(prev => Math.min(prev + 0.25, 3));
  }, []);

  const handleZoomOut = useCallback(() => {
    setZoom(prev => Math.max(prev - 0.25, 0.5));
  }, []);

  const handleZoomReset = useCallback(() => {
    setZoom(1);
  }, []);

  // Handle close
  const handleClose = useCallback(() => {
    setIsOpen(false);
    onClose?.();
  }, [onClose]);

  // Handle download
  const handleDownload = useCallback(() => {
    if (previewUrl) {
      const link = document.createElement('a');
      link.href = previewUrl;
      link.download = file.name;
      link.click();
    }
    onDownload?.();
  }, [previewUrl, file.name, onDownload]);

  // Get file icon
  const getFileIcon = () => {
    switch (previewType) {
      case 'image':
        return <PhotoIcon className="w-6 h-6" />;
      case 'video':
        return <FilmIcon className="w-6 h-6" />;
      case 'audio':
        return <MusicalNoteIcon className="w-6 h-6" />;
      case 'pdf':
      case 'text':
        return <DocumentTextIcon className="w-6 h-6" />;
      default:
        return <DocumentIcon className="w-6 h-6" />;
    }
  };

  // Render preview content
  const renderPreviewContent = () => {
    if (!previewUrl) {
      return (
        <div className="flex items-center justify-center h-96">
          <div className="text-center">
            <DocumentIcon className="w-16 h-16 mx-auto mb-4 text-default-300" />
            <p className="text-default-500">プレビューを読み込み中...</p>
          </div>
        </div>
      );
    }

    switch (previewType) {
      case 'image':
        return (
          <div className="relative overflow-auto max-h-[70vh]">
            <img
              src={previewUrl}
              alt={file.name}
              className="mx-auto"
              style={{
                transform: `scale(${zoom})`,
                transformOrigin: 'center',
                transition: 'transform 0.2s',
              }}
            />
          </div>
        );

      case 'video':
        return (
          <video
            controls
            className="w-full max-h-[70vh]"
            src={previewUrl}
          >
            お使いのブラウザは動画の再生に対応していません。
          </video>
        );

      case 'audio':
        return (
          <div className="flex items-center justify-center p-8">
            <audio controls className="w-full max-w-md">
              <source src={previewUrl} type={file.type} />
              お使いのブラウザは音声の再生に対応していません。
            </audio>
          </div>
        );

      case 'pdf':
        return (
          <iframe
            src={previewUrl}
            className="w-full h-[70vh]"
            title={file.name}
          />
        );

      case 'text':
        return (
          <div className="max-h-[70vh] overflow-auto">
            <iframe
              src={previewUrl}
              className="w-full h-full min-h-[400px]"
              title={file.name}
            />
          </div>
        );

      default:
        return (
          <div className="flex items-center justify-center h-96">
            <div className="text-center">
              <DocumentIcon className="w-16 h-16 mx-auto mb-4 text-default-300" />
              <p className="text-default-500 mb-2">
                このファイル形式はプレビューできません
              </p>
              <p className="text-sm text-default-400">
                ファイルタイプ: {file.type}
              </p>
            </div>
          </div>
        );
    }
  };

  // Render based on display mode
  if (config.displayMode === 'inline') {
    return (
      <Card>
        <CardBody className="space-y-4">
          {/* File Info */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {getFileIcon()}
              <div>
                <p className="font-medium">{file.name}</p>
                <p className="text-sm text-default-500">
                  {formatBytes(file.size)} • {file.type}
                </p>
              </div>
            </div>
            
            {/* Actions */}
            <div className="flex gap-2">
              {previewType === 'image' && config.enableZoom && (
                <>
                  <Button
                    isIconOnly
                    size="sm"
                    variant="flat"
                    onPress={handleZoomOut}
                  >
                    <MagnifyingGlassMinusIcon className="w-4 h-4" />
                  </Button>
                  <Button
                    size="sm"
                    variant="flat"
                    onPress={handleZoomReset}
                  >
                    {Math.round(zoom * 100)}%
                  </Button>
                  <Button
                    isIconOnly
                    size="sm"
                    variant="flat"
                    onPress={handleZoomIn}
                  >
                    <MagnifyingGlassPlusIcon className="w-4 h-4" />
                  </Button>
                </>
              )}
              {config.enableDownload && (
                <Button
                  size="sm"
                  color="primary"
                  variant="flat"
                  startContent={<ArrowDownTrayIcon className="w-4 h-4" />}
                  onPress={handleDownload}
                >
                  ダウンロード
                </Button>
              )}
            </div>
          </div>

          {/* Preview Content */}
          {renderPreviewContent()}
        </CardBody>
      </Card>
    );
  }

  if (config.displayMode === 'new-tab') {
    // Open in new tab immediately
    useEffect(() => {
      if (previewUrl) {
        window.open(previewUrl, '_blank');
        onClose?.();
      }
    }, [previewUrl, onClose]);

    return null;
  }

  // Modal display (default)
  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      size="5xl"
      scrollBehavior="inside"
    >
      <ModalContent>
        {(onClose) => (
          <>
            <ModalHeader className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {getFileIcon()}
                <div>
                  <p className="font-medium">{file.name}</p>
                  <p className="text-sm text-default-500">
                    {formatBytes(file.size)} • {file.type}
                  </p>
                </div>
              </div>
            </ModalHeader>
            
            <ModalBody>
              {renderPreviewContent()}
            </ModalBody>
            
            <ModalFooter>
              {previewType === 'image' && config.enableZoom && (
                <div className="flex gap-2 mr-auto">
                  <Button
                    isIconOnly
                    size="sm"
                    variant="flat"
                    onPress={handleZoomOut}
                  >
                    <MagnifyingGlassMinusIcon className="w-4 h-4" />
                  </Button>
                  <Button
                    size="sm"
                    variant="flat"
                    onPress={handleZoomReset}
                  >
                    {Math.round(zoom * 100)}%
                  </Button>
                  <Button
                    isIconOnly
                    size="sm"
                    variant="flat"
                    onPress={handleZoomIn}
                  >
                    <MagnifyingGlassPlusIcon className="w-4 h-4" />
                  </Button>
                </div>
              )}
              
              <Button
                color="danger"
                variant="light"
                onPress={onClose}
              >
                閉じる
              </Button>
              
              {config.enableDownload && (
                <Button
                  color="primary"
                  startContent={<ArrowDownTrayIcon className="w-4 h-4" />}
                  onPress={handleDownload}
                >
                  ダウンロード
                </Button>
              )}
            </ModalFooter>
          </>
        )}
      </ModalContent>
    </Modal>
  );
};