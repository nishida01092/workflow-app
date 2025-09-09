import { useEffect, useRef } from 'react';
import { Plus, ChevronRight } from 'lucide-react';
import { nodeUIRegistry } from '../../lib/node-ui-registry';

interface ContextMenuProps {
  x: number;
  y: number;
  onAddNode: (nodeType: string) => void;
  onClose: () => void;
}

// Get categories and nodes from the registry
const getCategoryIcon = (category: string) => {
  switch (category) {
    case 'Storage': return '💾';
    case 'Processing': return '⚙️';
    case 'AI': return '🤖';
    case 'Communication': return '📡';
    default: return '📦';
  }
};

export default function ContextMenu({ x, y, onAddNode, onClose }: ContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  
  // Get nodes by category from registry
  const nodesByCategory = nodeUIRegistry.getNodesByCategory();

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        onClose();
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [onClose]);

  return (
    <div
      ref={menuRef}
      className="absolute z-[10001] bg-white rounded-lg shadow-xl border border-gray-200 py-2 min-w-[240px] animate-in fade-in-0 zoom-in-95 duration-100"
      style={{
        left: `${x}px`,
        top: `${y}px`,
      }}
    >
      <div className="px-3 py-2 text-sm font-semibold text-gray-700 border-b border-gray-100 flex items-center gap-2">
        <Plus size={16} />
        Add Node
      </div>

      {Array.from(nodesByCategory.entries()).map(([category, nodes]) => (
        <div key={category} className="relative group">
          <div className="px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 cursor-pointer flex items-center justify-between">
            <span>
              {getCategoryIcon(category)} {category}
            </span>
            <ChevronRight size={14} className="text-gray-400" />
          </div>

          {/* Submenu */}
          <div className="absolute left-full top-0 ml-1 hidden group-hover:block">
            <div className="bg-white rounded-lg shadow-xl border border-gray-200 py-2 min-w-[200px]">
              {nodes.map((node) => (
                <button
                  key={node.id}
                  onClick={() => onAddNode(node.id)}
                  className="w-full px-3 py-2 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700 flex items-center gap-2 transition-colors"
                >
                  <span className="text-base">{node.icon || '📦'}</span>
                  <span>{node.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      ))}

      <div className="border-t border-gray-100 mt-2 pt-2">
        <button
          onClick={onClose}
          className="w-full px-3 py-2 text-sm text-gray-500 hover:bg-gray-50 text-left"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}