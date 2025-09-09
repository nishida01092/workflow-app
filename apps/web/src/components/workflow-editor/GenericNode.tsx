import { useMemo } from 'react';
import { Handle, Position } from '@xyflow/react';
import { Card, CardBody, Badge } from '@heroui/react';
import type { NodeProps } from '@xyflow/react';
import type { NodeMetadata, DynamicNodeMetadata } from '@workflow-app/node-core';

/**
 * 汎用ノードコンポーネント
 * すべてのノードがこのコンポーネントを使用し、メタデータから動的にUIを生成
 * 標準化されたハンドラー構成: すべてのノードは必ず2つのハンドラー（input/output）を持つ
 */
export interface GenericNodeData {
  metadata: NodeMetadata | DynamicNodeMetadata;
  parameters: Record<string, any>;
  mode?: string; // Current operation mode for dynamic nodes
  status?: 'idle' | 'running' | 'success' | 'error';
  compatibleHandles?: string[]; // IDs of compatible handles during connection
  isConnecting?: boolean; // Whether a connection is being made
  [key: string]: any; // Additional properties for compatibility
}

export const GenericNode = ({ 
  data, 
  selected,
  isConnectable = true
}: NodeProps) => {
  const nodeData = data as GenericNodeData;
  const { metadata, status = 'idle' } = nodeData;

  // 現在のモードを取得
  const currentMode = useMemo(() => {
    const defaultMode = 'defaultMode' in metadata ? metadata.defaultMode : undefined;
    return nodeData.mode || defaultMode || 'input';
  }, [nodeData.mode, metadata]);

  // 現在のモードでのハンドラー動作を取得
  const handlerBehavior = useMemo(() => {
    if (metadata.handlerBehavior && currentMode && currentMode in metadata.handlerBehavior) {
      return metadata.handlerBehavior[currentMode as keyof typeof metadata.handlerBehavior];
    }
    // デフォルトの動作設定
    return {
      input: { active: true, dataType: 'any' as const, multiple: true },
      output: { active: true, dataType: 'any' as const, broadcast: true }
    };
  }, [metadata, currentMode]);

  // ハンドラーの表示状態を決定
  const shouldShowInput = useMemo(() => {
    // トリガーモードでは入力を非表示（ワークフローの開始点）
    if (currentMode === 'trigger') return false;
    return handlerBehavior?.input?.active !== false;
  }, [currentMode, handlerBehavior]);

  const shouldShowOutput = useMemo(() => {
    // すべてのモードで出力は表示（データフローの継続性のため）
    return handlerBehavior?.output?.active !== false;
  }, [handlerBehavior]);

  // 設定されたパラメータの要約を表示
  const getParameterSummary = () => {
    const params = nodeData.parameters || {};
    const summaryItems: string[] = [];
    
    // 重要なパラメータのみを表示（最大3つ）
    Object.entries(params).slice(0, 3).forEach(([key, value]) => {
      if (value && value !== '') {
        const displayValue = typeof value === 'string' && value.length > 20 
          ? value.substring(0, 20) + '...' 
          : String(value);
        summaryItems.push(`${key}: ${displayValue}`);
      }
    });
    
    return summaryItems;
  };

  // ステータスカラーの取得
  const getStatusColor = () => {
    switch (status) {
      case 'running': return 'primary';
      case 'success': return 'success';
      case 'error': return 'danger';
      default: return 'default';
    }
  };

  // ノードカラーの取得（カテゴリ別）
  const getNodeColor = () => {
    switch (metadata.category) {
      case 'Storage': return '#4285F4';
      case 'Processing': return '#34A853';
      case 'AI': return '#EA4335';
      case 'Communication': return '#FBBC04';
      default: return '#9E9E9E';
    }
  };

  return (
    <div className="relative">
      {/* Standardized Input Handler - All nodes have exactly one input handler */}
      {shouldShowInput && (
        <Handle
          type="target"
          position={Position.Left}
          id="input"
          isConnectable={isConnectable}
          style={{
            background: '#9CA3AF',
            width: 12,
            height: 12,
            border: '2px solid #fff',
            borderRadius: '50%'
          }}
        />
      )}

      {/* Standardized Output Handler - All nodes have exactly one output handler */}
      {shouldShowOutput && (
        <Handle
          type="source"
          position={Position.Right}
          id="output"
          isConnectable={isConnectable}
          style={{
            background: '#34A853',
            width: 12,
            height: 12,
            border: '2px solid #fff',
            borderRadius: '50%'
          }}
        />
      )}

      <Card 
        className={`min-w-[240px] max-w-[280px] cursor-pointer ${selected ? 'ring-2 ring-primary' : ''}`}
        style={{ 
          borderTop: `4px solid ${getNodeColor()}`,
          transition: 'all 0.2s ease'
        }}
      >
        <CardBody className="p-3">
          {/* ヘッダー */}
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <span className="text-xl">{metadata.icon}</span>
              <div>
                <h3 className="text-sm font-semibold">{nodeData.label || metadata.name}</h3>
                <p className="text-xs text-gray-500">{metadata.category}</p>
              </div>
            </div>
            <Badge 
              color={getStatusColor()} 
              variant="flat" 
              size="sm"
              className="capitalize"
            >
              {status}
            </Badge>
          </div>

          {/* 現在のモード表示（動的ノードの場合） */}
          {'supportedModes' in metadata && metadata.supportedModes && metadata.supportedModes.length > 1 && (
            <div className="mb-2">
              <Badge variant="flat" size="sm" color="secondary">
                Mode: {currentMode}
              </Badge>
            </div>
          )}

          {/* パラメータサマリー */}
          {getParameterSummary().length > 0 && (
            <div className="mt-2 pt-2 border-t border-gray-200">
              <div className="text-xs text-gray-600 space-y-1">
                {getParameterSummary().map((item, index) => (
                  <div key={index} className="truncate">
                    {item}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 設定が必要な場合の通知 */}
          {(!nodeData.parameters || Object.keys(nodeData.parameters).length === 0) && (
            <div className="mt-2 p-2 bg-warning-50 text-warning-600 rounded text-xs text-center">
              Click to configure
            </div>
          )}

          {/* エラーメッセージ */}
          {status === 'error' && (
            <div className="mt-2 p-2 bg-danger-50 text-danger-600 rounded text-xs">
              Error occurred during execution
            </div>
          )}
        </CardBody>
    </Card>
    </div>
  );
};