import { useState, useEffect, useRef, useMemo } from 'react';
import { Modal, ModalContent, Input } from '@heroui/react';
import { Search, Clock, Save, Settings } from 'lucide-react';
import { nodeUIRegistry } from '../../lib/node-ui-registry';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onAction: (action: { type: string; nodeType?: string; [key: string]: any }) => void;
}

// Get node items from registry
const getAllNodeItems = () => {
  return nodeUIRegistry.getAllNodes().map(node => ({
    type: node.id,
    label: node.name,
    category: node.category,
    icon: node.icon || '📦',
  }));
};

const actionItems = [
  { type: 'save', label: '保存', shortcut: 'Ctrl+S', icon: <Save size={16} /> },
  { type: 'settings', label: '設定', shortcut: '', icon: <Settings size={16} /> },
];

export default function CommandPalette({ isOpen, onClose, onAction }: CommandPaletteProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  
  // Get node items from registry
  const nodeItems = useMemo(() => getAllNodeItems(), [isOpen]);

  // Get recent nodes from localStorage
  const recentNodes = useMemo(() => {
    try {
      const stored = localStorage.getItem('recentNodes');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  }, [isOpen]);

  // Filter items based on search query
  const filteredItems = useMemo(() => {
    const query = searchQuery.toLowerCase();
    
    if (!query) {
      // Show recent nodes when no search query
      const recentItems = recentNodes
        .map((nodeType: string) => nodeItems.find(item => item.type === nodeType))
        .filter(Boolean)
        .slice(0, 3);
      
      return [
        ...recentItems.map((item: any) => ({ ...item, isRecent: true })),
        ...nodeItems.slice(0, 5),
        ...actionItems,
      ];
    }

    // Fuzzy search
    const nodeResults = nodeItems.filter(item =>
      item.label.toLowerCase().includes(query) ||
      item.category.toLowerCase().includes(query) ||
      item.type.toLowerCase().includes(query)
    );

    const actionResults = actionItems.filter(item =>
      item.label.toLowerCase().includes(query) ||
      item.type.toLowerCase().includes(query)
    );

    return [...nodeResults, ...actionResults];
  }, [searchQuery, recentNodes, nodeItems]);

  // Reset state when opened
  useEffect(() => {
    if (isOpen) {
      setSearchQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  // Handle keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;

      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault();
          setSelectedIndex(prev => (prev + 1) % filteredItems.length);
          break;
        case 'ArrowUp':
          e.preventDefault();
          setSelectedIndex(prev => (prev - 1 + filteredItems.length) % filteredItems.length);
          break;
        case 'Enter':
          e.preventDefault();
          const selectedItem = filteredItems[selectedIndex];
          if (selectedItem) {
            handleSelectItem(selectedItem);
          }
          break;
        case 'Escape':
          e.preventDefault();
          onClose();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, selectedIndex, filteredItems, onClose]);

  // Scroll selected item into view
  useEffect(() => {
    if (listRef.current) {
      const selectedElement = listRef.current.children[selectedIndex] as HTMLElement;
      selectedElement?.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedIndex]);

  const handleSelectItem = (item: any) => {
    if ('type' in item && nodeItems.some(n => n.type === item.type)) {
      // It's a node item
      onAction({ type: 'addNode', nodeType: item.type });
      
      // Update recent nodes
      const recent = [item.type, ...recentNodes.filter((t: string) => t !== item.type)].slice(0, 5);
      localStorage.setItem('recentNodes', JSON.stringify(recent));
    } else {
      // It's an action item
      onAction({ type: item.type });
    }
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      placement="top"
      className="max-w-2xl"
      hideCloseButton
      isDismissable
      classNames={{
        base: "bg-transparent shadow-none",
        wrapper: "items-start pt-[10vh]",
      }}
    >
      <ModalContent className="bg-white/98 backdrop-blur-xl shadow-2xl border border-gray-200 rounded-xl overflow-hidden">
        <div className="relative">
          {/* Search Input */}
          <div className="flex items-center px-4 py-3 border-b border-gray-200">
            <Search size={20} className="text-gray-400 mr-3" />
            <Input
              ref={inputRef}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search for nodes or actions..."
              className="flex-1"
              size="lg"
              variant="flat"
              classNames={{
                input: "bg-transparent text-base",
                inputWrapper: "bg-transparent shadow-none",
              }}
            />
            <div className="flex items-center gap-2 ml-3 text-xs text-gray-400">
              <kbd className="px-2 py-1 bg-gray-100 rounded">↑↓</kbd>
              <span>選択</span>
              <kbd className="px-2 py-1 bg-gray-100 rounded">Enter</kbd>
              <span>確定</span>
              <kbd className="px-2 py-1 bg-gray-100 rounded">Esc</kbd>
              <span>閉じる</span>
            </div>
          </div>

          {/* Results List */}
          <div ref={listRef} className="max-h-[400px] overflow-y-auto">
            {filteredItems.length === 0 ? (
              <div className="px-4 py-8 text-center text-gray-500">
                検索結果が見つかりません
              </div>
            ) : (
              <>
                {/* Recent section */}
                {!searchQuery && filteredItems.some((item: any) => item.isRecent) && (
                  <>
                    <div className="px-4 py-2 text-xs font-semibold text-gray-500 bg-gray-50">
                      <Clock size={12} className="inline mr-1" />
                      最近使用したノード
                    </div>
                    {filteredItems
                      .filter((item: any) => item.isRecent)
                      .map((item: any, index: number) => (
                        <CommandItem
                          key={`recent-${item.type}`}
                          item={item}
                          isSelected={selectedIndex === index}
                          onClick={() => handleSelectItem(item)}
                        />
                      ))}
                  </>
                )}

                {/* All items */}
                {!searchQuery && (
                  <div className="px-4 py-2 text-xs font-semibold text-gray-500 bg-gray-50">
                    すべてのノード
                  </div>
                )}
                {filteredItems
                  .filter((item: any) => !item.isRecent)
                  .map((item: any, index: number) => {
                    const actualIndex = filteredItems.filter((i: any) => i.isRecent).length + index;
                    return (
                      <CommandItem
                        key={item.type}
                        item={item}
                        isSelected={selectedIndex === actualIndex}
                        onClick={() => handleSelectItem(item)}
                      />
                    );
                  })}
              </>
            )}
          </div>
        </div>
      </ModalContent>
    </Modal>
  );
}

function CommandItem({ item, isSelected, onClick }: any) {
  const isNode = 'category' in item;
  
  return (
    <button
      onClick={onClick}
      className={`w-full px-4 py-3 flex items-center justify-between hover:bg-blue-50 transition-colors ${
        isSelected ? 'bg-blue-50' : ''
      }`}
    >
      <div className="flex items-center gap-3">
        {isNode ? (
          <>
            <span className="text-lg">{item.icon}</span>
            <div className="text-left">
              <div className="text-sm font-medium">{item.label}</div>
              <div className="text-xs text-gray-500">{item.category}</div>
            </div>
          </>
        ) : (
          <>
            <span className="text-gray-600">{item.icon}</span>
            <span className="text-sm font-medium">{item.label}</span>
          </>
        )}
      </div>
      {item.shortcut && (
        <kbd className="px-2 py-1 text-xs bg-gray-100 rounded">{item.shortcut}</kbd>
      )}
      {item.isRecent && (
        <span className="text-xs text-gray-400">最近使用</span>
      )}
    </button>
  );
}