import { useEffect } from 'react';
import { Card, CardBody, Chip, ScrollShadow, Accordion, AccordionItem } from '@heroui/react';
import { nodeUIRegistry } from '../../lib/node-ui-registry';
import { initializeNodeRegistry } from '../../lib/node-registry-adapter';

interface GenericNodePaletteProps {
  onDragStart: (event: React.DragEvent, nodeType: string, label: string) => void;
}

/**
 * 汎用ノードパレット
 * レジストリに登録されたノードを自動的に表示
 */
export function GenericNodePalette({ onDragStart }: GenericNodePaletteProps) {
  // 初期化時にノードを登録
  useEffect(() => {
    initializeNodeRegistry();
  }, []);

  // カテゴリ別にノードを取得
  const nodesByCategory = nodeUIRegistry.getNodesByCategory();
  
  // カテゴリの色を取得
  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'Storage': return 'primary';
      case 'Processing': return 'success';
      case 'AI': return 'danger';
      case 'Communication': return 'warning';
      default: return 'default';
    }
  };

  // カテゴリのアイコンを取得
  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'Storage': return '💾';
      case 'Processing': return '⚙️';
      case 'AI': return '🤖';
      case 'Communication': return '📡';
      default: return '📦';
    }
  };

  const handleDragStart = (event: React.DragEvent, node: any) => {
    onDragStart(event, node.id, node.name);
    event.dataTransfer.effectAllowed = 'move';
  };

  return (
    <div className="w-80 h-full bg-gray-50 border-r border-gray-200 flex flex-col">
      {/* ヘッダー */}
      <div className="p-4 bg-white border-b border-gray-200">
        <h3 className="text-lg font-bold text-gray-800">Node Library</h3>
        <p className="text-xs text-gray-600 mt-1">
          Drag nodes to canvas or double-click to add
        </p>
      </div>

      {/* 検索バー（将来の拡張用） */}
      <div className="p-4 bg-white border-b border-gray-200">
        <input
          type="text"
          placeholder="Search nodes..."
          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
        />
      </div>

      {/* ノードリスト */}
      <ScrollShadow className="flex-1 p-4">
        <Accordion 
          selectionMode="multiple" 
          defaultExpandedKeys={Array.from(nodesByCategory.keys())}
        >
          {Array.from(nodesByCategory.entries()).map(([category, nodes]) => (
            <AccordionItem
              key={category}
              aria-label={category}
              title={
                <div className="flex items-center gap-2">
                  <span className="text-lg">{getCategoryIcon(category)}</span>
                  <span className="font-semibold">{category}</span>
                  <Chip size="sm" variant="flat" color={getCategoryColor(category)}>
                    {nodes.length}
                  </Chip>
                </div>
              }
            >
              <div className="space-y-2 pb-2">
                {nodes.map((node) => (
                  <Card
                    key={node.id}
                    isPressable
                    isHoverable
                    className="cursor-move transition-all duration-200"
                    draggable
                    onDragStart={(e) => handleDragStart(e, node)}
                    onDoubleClick={() => {
                      // ダブルクリックで中央に追加（実装は親コンポーネントで）
                      console.log('Add node to center:', node.id);
                    }}
                  >
                    <CardBody className="p-3">
                      <div className="flex items-start gap-3">
                        {/* アイコン */}
                        <div className="text-2xl flex-shrink-0">
                          {node.icon || '📦'}
                        </div>
                        
                        {/* 情報 */}
                        <div className="flex-1 min-w-0">
                          <h5 className="text-sm font-semibold text-gray-800 truncate">
                            {node.name}
                          </h5>
                          <p className="text-xs text-gray-500 mt-1 line-clamp-2">
                            {node.description}
                          </p>
                          
                          {/* モードバッジ */}
                          {node.supportedModes && node.supportedModes.length > 1 && (
                            <div className="flex flex-wrap gap-1 mt-2">
                              {node.supportedModes.map((mode) => (
                                <Chip
                                  key={mode}
                                  size="sm"
                                  variant="flat"
                                  className="text-xs capitalize"
                                >
                                  {mode}
                                </Chip>
                              ))}
                            </div>
                          )}
                          
                          {/* 統合ノードバッジ */}
                          {node.supportedModes && node.supportedModes.length > 1 && (
                            <div className="mt-2">
                              <Chip
                                size="sm"
                                color="secondary"
                                variant="flat"
                                className="text-xs"
                              >
                                Unified Node
                              </Chip>
                            </div>
                          )}
                        </div>
                      </div>
                    </CardBody>
                  </Card>
                ))}
              </div>
            </AccordionItem>
          ))}
        </Accordion>
      </ScrollShadow>

      {/* フッター */}
      <div className="p-4 bg-white border-t border-gray-200">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs text-gray-600">
            <span>💡</span>
            <span>Drag to add • Double-click for center</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-gray-600">
            <span>🔌</span>
            <span>Connect nodes by dragging handles</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-gray-600">
            <span>🔑</span>
            <span>Configure API keys in node settings</span>
          </div>
        </div>
      </div>
    </div>
  );
}