import { useState, useEffect } from 'react';
import { Button, Card, CardBody } from '@heroui/react';
import { HelpCircle, X } from 'lucide-react';

interface HelpOverlayProps {
  isOpen: boolean;
  onClose: () => void;
}

interface HelpItem {
  id: string;
  title: string;
  description: string;
  position?: { top?: string; left?: string; right?: string; bottom?: string };
}

const helpItems: HelpItem[] = [
  {
    id: 'node-palette',
    title: 'Node Palette',
    description: 'Drag nodes from here to add them to your workflow',
    position: { top: '120px', left: '20px' }
  },
  {
    id: 'canvas',
    title: 'Canvas',
    description: 'Drop nodes here and connect them to create workflows',
    position: { top: '50%', left: '50%' }
  },
  {
    id: 'minimap',
    title: 'MiniMap',
    description: 'Navigate large workflows easily',
    position: { bottom: '20px', right: '20px' }
  },
  {
    id: 'controls',
    title: 'Controls',
    description: 'Zoom in/out and fit view',
    position: { bottom: '20px', left: '20px' }
  },
  {
    id: 'save-button',
    title: 'Save',
    description: 'Save your workflow (Ctrl+S)',
    position: { top: '80px', left: '20px' }
  },
  {
    id: 'connection-rules',
    title: 'Connection Rules',
    description: '• Green handles = Compatible\n• Red handles = Required\n• Gray handles = Optional\n• Same data types can connect',
    position: { top: '200px', right: '20px' }
  }
];

export const HelpOverlay = ({ isOpen, onClose }: HelpOverlayProps) => {
  const [currentStep, setCurrentStep] = useState(0);

  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight' && currentStep < helpItems.length - 1) {
        setCurrentStep(currentStep + 1);
      } else if (e.key === 'ArrowLeft' && currentStep > 0) {
        setCurrentStep(currentStep - 1);
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleKeyPress);
      return () => document.removeEventListener('keydown', handleKeyPress);
    }
  }, [isOpen, currentStep, onClose]);

  if (!isOpen) return null;

  return (
    <>
      {/* Dark overlay */}
      <div 
        className="fixed inset-0 bg-black/60 z-[9998] backdrop-blur-sm"
        onClick={onClose}
      />
      
      {/* Help items */}
      {helpItems.map((item, index) => {
        const isActive = index === currentStep;
        const position = item.position || { top: '50%', left: '50%' };
        
        return (
          <Card
            key={item.id}
            className={`fixed z-[9999] transition-all duration-300 bg-white ${
              isActive 
                ? 'opacity-100 scale-100 shadow-2xl' 
                : 'opacity-60 scale-95'
            }`}
            style={{
              ...position,
              transform: position.left === '50%' && position.top === '50%' 
                ? 'translate(-50%, -50%)' 
                : undefined,
              maxWidth: '300px'
            }}
          >
            <CardBody className="p-4">
              <div className="flex items-start justify-between mb-2">
                <h3 className="text-lg font-semibold flex items-center gap-2">
                  <HelpCircle size={20} className="text-primary" />
                  {item.title}
                </h3>
                {isActive && (
                  <Button
                    isIconOnly
                    size="sm"
                    variant="light"
                    onPress={onClose}
                  >
                    <X size={16} />
                  </Button>
                )}
              </div>
              
              <p className="text-sm text-gray-800 whitespace-pre-line">
                {item.description}
              </p>
              
              {isActive && (
                <div className="mt-4 flex items-center justify-between">
                  <div className="text-xs text-gray-700">
                    {currentStep + 1} / {helpItems.length}
                  </div>
                  
                  <div className="flex gap-1">
                    <Button
                      size="sm"
                      variant="flat"
                      onPress={() => setCurrentStep(Math.max(0, currentStep - 1))}
                      isDisabled={currentStep === 0}
                    >
                      ←
                    </Button>
                    <Button
                      size="sm"
                      variant="flat"
                      onPress={() => setCurrentStep(Math.min(helpItems.length - 1, currentStep + 1))}
                      isDisabled={currentStep === helpItems.length - 1}
                    >
                      →
                    </Button>
                  </div>
                </div>
              )}
            </CardBody>
          </Card>
        );
      })}
      
      {/* Instructions */}
      <div className="fixed bottom-10 left-1/2 transform -translate-x-1/2 z-[10000]">
        <Card className="shadow-xl">
          <CardBody className="p-4">
            <p className="text-sm font-medium text-center">
              Use ← → arrow keys to navigate • Press ESC to exit
            </p>
          </CardBody>
        </Card>
      </div>
    </>
  );
};