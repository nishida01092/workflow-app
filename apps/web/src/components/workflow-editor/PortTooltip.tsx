import { useState, useRef, useEffect } from 'react';
import { Tooltip } from '@heroui/react';
import type { NodePort } from '@workflow-app/node-core';

interface PortTooltipProps {
  port: NodePort;
  type: 'input' | 'output';
  children: React.ReactElement;
}

const getDataTypeIcon = (type: string) => {
  switch (type) {
    case 'image': return '🖼️';
    case 'text': return '📝';
    case 'number': return '🔢';
    case 'boolean': return '☑️';
    case 'json': return '📊';
    case 'any': return '✨';
    default: return '📦';
  }
};

const getDataTypeColor = (type: string) => {
  switch (type) {
    case 'image': return '#4285F4';
    case 'text': return '#34A853';
    case 'number': return '#EA4335';
    case 'boolean': return '#FBBC04';
    case 'json': return '#9C27B0';
    case 'any': return '#607D8B';
    default: return '#9E9E9E';
  }
};

export const PortTooltip = ({ port, type, children }: PortTooltipProps) => {
  const [isVisible, setIsVisible] = useState(false);
  const timeoutRef = useRef<NodeJS.Timeout | undefined>(undefined);

  const handleMouseEnter = () => {
    timeoutRef.current = setTimeout(() => {
      setIsVisible(true);
    }, 500);
  };

  const handleMouseLeave = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    setIsVisible(false);
  };

  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  const tooltipContent = (
    <div className="p-2 space-y-2 min-w-[200px]">
      {/* ヘッダー */}
      <div className="flex items-center justify-between">
        <span className="font-semibold text-sm">{port.name}</span>
        <span 
          className="px-2 py-0.5 rounded text-xs font-medium text-white"
          style={{ backgroundColor: getDataTypeColor(port.type) }}
        >
          {getDataTypeIcon(port.type)} {port.type}
        </span>
      </div>
      
      {/* 説明 */}
      {port.description && (
        <p className="text-xs text-gray-600">{port.description}</p>
      )}
      
      {/* メタ情報 */}
      <div className="space-y-1 pt-1 border-t border-gray-200">
        <div className="flex items-center justify-between text-xs">
          <span className="text-gray-500">Direction:</span>
          <span className="font-medium capitalize">{type}</span>
        </div>
        
        {port.required !== undefined && (
          <div className="flex items-center justify-between text-xs">
            <span className="text-gray-500">Required:</span>
            <span className={`font-medium ${port.required ? 'text-red-500' : 'text-gray-400'}`}>
              {port.required ? 'Yes' : 'No'}
            </span>
          </div>
        )}
        
        {port.defaultValue !== undefined && (
          <div className="flex items-center justify-between text-xs">
            <span className="text-gray-500">Default:</span>
            <span className="font-medium truncate max-w-[100px]">
              {JSON.stringify(port.defaultValue)}
            </span>
          </div>
        )}
      </div>
      
      {/* 接続ヒント */}
      <div className="pt-2 border-t border-gray-200">
        <p className="text-xs text-blue-600">
          {type === 'output' 
            ? '💡 Drag from here to connect to compatible inputs'
            : '💡 Drop connections from outputs here'}
        </p>
        
        {port.type === 'any' && (
          <p className="text-xs text-green-600 mt-1">
            ✅ Compatible with all data types
          </p>
        )}
      </div>
    </div>
  );

  return (
    <Tooltip
      isOpen={isVisible}
      content={tooltipContent}
      placement={type === 'input' ? 'left' : 'right'}
      classNames={{
        base: "max-w-xs",
        content: "bg-white shadow-lg border border-gray-200"
      }}
    >
      <div 
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        style={{ display: 'inline-block' }}
      >
        {children}
      </div>
    </Tooltip>
  );
};