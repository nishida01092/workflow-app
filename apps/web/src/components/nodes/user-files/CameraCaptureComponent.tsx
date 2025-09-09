import React, { useState, useRef, useCallback, useEffect } from 'react';
import { 
  Card, 
  CardBody, 
  Button, 
  Select,
  SelectItem,
  Slider,
  Switch,
  cn,
} from '@heroui/react';
import { 
  CameraIcon,
  ArrowPathIcon,
  PhotoIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import type { CameraConfig, CapturedImage } from '@workflow-app/node-user-files';

interface CameraCaptureComponentProps {
  nodeId: string;
  config: CameraConfig;
  onCaptureComplete: (image: CapturedImage) => void;
  onError?: (error: Error) => void;
}

export const CameraCaptureComponent: React.FC<CameraCaptureComponentProps> = ({
  nodeId,
  config,
  onCaptureComplete,
  onError,
}) => {
  const [isStreaming, setIsStreaming] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>(
    config.facingMode || 'environment'
  );
  const [quality, setQuality] = useState(config.quality || 0.9);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Get available cameras
  useEffect(() => {
    navigator.mediaDevices.enumerateDevices().then(deviceList => {
      const videoDevices = deviceList.filter(device => device.kind === 'videoinput');
      setDevices(videoDevices);
      if (videoDevices.length > 0 && !selectedDeviceId) {
        setSelectedDeviceId(videoDevices[0].deviceId);
      }
    }).catch(err => {
      console.error('Failed to enumerate devices:', err);
      onError?.(new Error('カメラデバイスの取得に失敗しました'));
    });
  }, [selectedDeviceId, onError]);

  // Start camera stream
  const startCamera = useCallback(async () => {
    try {
      // Stop existing stream if any
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }

      const constraints: MediaStreamConstraints = {
        video: {
          facingMode,
          width: { ideal: config.maxWidth || 1920 },
          height: { ideal: config.maxHeight || 1080 },
          ...(selectedDeviceId && { deviceId: selectedDeviceId }),
        },
        audio: false,
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      setIsStreaming(true);
    } catch (err) {
      console.error('Failed to start camera:', err);
      onError?.(new Error('カメラの起動に失敗しました'));
    }
  }, [facingMode, selectedDeviceId, config.maxWidth, config.maxHeight, onError]);

  // Stop camera stream
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    
    setIsStreaming(false);
  }, []);

  // Switch camera
  const switchCamera = useCallback(() => {
    const newMode = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(newMode);
    
    if (isStreaming) {
      stopCamera();
      setTimeout(() => {
        startCamera();
      }, 100);
    }
  }, [facingMode, isStreaming, stopCamera, startCamera]);

  // Capture image
  const captureImage = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');

    if (!context) return;

    // Set canvas dimensions
    const width = Math.min(video.videoWidth, config.maxWidth || 1920);
    const height = Math.min(video.videoHeight, config.maxHeight || 1080);
    
    canvas.width = width;
    canvas.height = height;

    // Draw video frame to canvas
    context.drawImage(video, 0, 0, width, height);

    // Convert to blob
    canvas.toBlob(
      (blob) => {
        if (!blob) return;

        // Convert blob to data URL for preview
        const reader = new FileReader();
        reader.onloadend = () => {
          setCapturedImage(reader.result as string);
        };
        reader.readAsDataURL(blob);

        // Convert blob to buffer for processing
        blob.arrayBuffer().then(arrayBuffer => {
          const buffer = Buffer.from(arrayBuffer);
          
          const capturedImage: CapturedImage = {
            data: buffer,
            format: config.format || 'jpeg',
            width,
            height,
            size: buffer.length,
          };

          onCaptureComplete(capturedImage);
        });
      },
      `image/${config.format || 'jpeg'}`,
      quality
    );
  }, [config.format, config.maxWidth, config.maxHeight, quality, onCaptureComplete]);

  // Retake photo
  const retake = useCallback(() => {
    setCapturedImage(null);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  return (
    <div className="space-y-4">
      {/* Camera Settings */}
      {!isStreaming && !capturedImage && (
        <Card>
          <CardBody className="space-y-4">
            <h3 className="text-lg font-semibold">カメラ設定</h3>
            
            {/* Device Selection */}
            {devices.length > 1 && (
              <Select
                label="カメラデバイス"
                selectedKeys={[selectedDeviceId]}
                onSelectionChange={(keys) => {
                  const deviceId = Array.from(keys)[0] as string;
                  setSelectedDeviceId(deviceId);
                }}
              >
                {devices.map(device => (
                  <SelectItem key={device.deviceId} value={device.deviceId}>
                    {device.label || `Camera ${device.deviceId.slice(0, 8)}`}
                  </SelectItem>
                ))}
              </Select>
            )}
            
            {/* Camera Direction */}
            <div className="flex items-center justify-between">
              <span>カメラの向き</span>
              <Switch
                isSelected={facingMode === 'user'}
                onValueChange={(selected) => setFacingMode(selected ? 'user' : 'environment')}
                size="sm"
              >
                {facingMode === 'user' ? '前面' : '背面'}
              </Switch>
            </div>
            
            {/* Image Quality */}
            <div>
              <div className="flex justify-between mb-2">
                <span>画像品質</span>
                <span className="text-default-500">{Math.round(quality * 100)}%</span>
              </div>
              <Slider
                value={quality}
                onChange={(value) => setQuality(value as number)}
                minValue={0.1}
                maxValue={1}
                step={0.1}
                size="sm"
                color="primary"
              />
            </div>
            
            {/* Format Selection */}
            <Select
              label="画像フォーマット"
              selectedKeys={[config.format || 'jpeg']}
              isDisabled
            >
              <SelectItem key="jpeg">JPEG</SelectItem>
              <SelectItem key="png">PNG</SelectItem>
              <SelectItem key="webp">WebP</SelectItem>
            </Select>
          </CardBody>
        </Card>
      )}

      {/* Camera View */}
      {!capturedImage && (
        <Card>
          <CardBody className="p-0 relative">
            {/* Video Preview */}
            <div className="relative aspect-video bg-black rounded-lg overflow-hidden">
              <video
                ref={videoRef}
                className={cn(
                  'w-full h-full object-cover',
                  !isStreaming && 'hidden'
                )}
                playsInline
                muted
              />
              
              {/* Placeholder when not streaming */}
              {!isStreaming && (
                <div className="absolute inset-0 flex items-center justify-center bg-default-100">
                  <CameraIcon className="w-24 h-24 text-default-300" />
                </div>
              )}
            </div>
            
            {/* Camera Controls */}
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2">
              {!isStreaming ? (
                <Button
                  color="primary"
                  size="lg"
                  startContent={<CameraIcon className="w-5 h-5" />}
                  onPress={startCamera}
                >
                  カメラを開始
                </Button>
              ) : (
                <>
                  <Button
                    isIconOnly
                    color="default"
                    size="lg"
                    variant="flat"
                    className="bg-white/90"
                    onPress={switchCamera}
                  >
                    <ArrowPathIcon className="w-5 h-5" />
                  </Button>
                  <Button
                    color="primary"
                    size="lg"
                    isIconOnly
                    className="w-16 h-16"
                    onPress={captureImage}
                  >
                    <PhotoIcon className="w-8 h-8" />
                  </Button>
                  <Button
                    isIconOnly
                    color="danger"
                    size="lg"
                    variant="flat"
                    className="bg-white/90"
                    onPress={stopCamera}
                  >
                    <XMarkIcon className="w-5 h-5" />
                  </Button>
                </>
              )}
            </div>
          </CardBody>
        </Card>
      )}

      {/* Captured Image Preview */}
      {capturedImage && (
        <Card>
          <CardBody className="space-y-4">
            <h3 className="text-lg font-semibold">撮影した画像</h3>
            <div className="relative aspect-video bg-black rounded-lg overflow-hidden">
              <img
                src={capturedImage}
                alt="Captured"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="flex gap-2">
              <Button
                color="default"
                variant="flat"
                onPress={retake}
                className="flex-1"
              >
                撮り直す
              </Button>
              <Button
                color="primary"
                onPress={() => {
                  // Image has already been processed in captureImage
                  setCapturedImage(null);
                  stopCamera();
                }}
                className="flex-1"
              >
                この画像を使用
              </Button>
            </div>
          </CardBody>
        </Card>
      )}

      {/* Hidden canvas for image capture */}
      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
};