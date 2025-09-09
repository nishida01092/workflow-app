import { useEffect, useRef, useState } from 'react';
import { Star, ChevronRight } from 'lucide-react';

interface SmartConnectionMenuProps {
  x: number;
  y: number;
  sourceNodeId: string;
  onSelectNode: (nodeType: string) => void;
  onClose: () => void;
}

// Recommendation logic based on source node type
const getRecommendedNodes = (sourceNodeId: string) => {
  // This is a simplified version - in production, this would use ML/statistics
  const recommendations: Record<string, Array<{ type: string; label: string; score: number }>> = {
    webhook: [
      { type: 'cloudinary', label: 'Cloudinary Processing', score: 95 },
      { type: 'openai', label: 'OpenAI Vision', score: 88 },
      { type: 'google-drive', label: 'Google Drive', score: 76 },
    ],
    'google-drive': [
      { type: 'cloudinary', label: 'Cloudinary Processing', score: 90 },
      { type: 'openai', label: 'OpenAI Vision', score: 88 },
      { type: 'slack', label: 'Slack Notification', score: 75 },
    ],
    cloudinary: [
      { type: 'google-drive', label: 'Google Drive', score: 92 },
      { type: 'slack', label: 'Slack Notification', score: 85 },
      { type: 'webhook', label: 'Webhook Output', score: 80 },
    ],
    openai: [
      { type: 'slack', label: 'Slack Notification', score: 90 },
      { type: 'google-drive', label: 'Google Drive', score: 85 },
      { type: 'webhook', label: 'Webhook Output', score: 75 },
    ],
    slack: [
      { type: 'webhook', label: 'Webhook', score: 80 },
      { type: 'google-drive', label: 'Google Drive', score: 75 },
      { type: 'cloudinary', label: 'Cloudinary', score: 70 },
    ],
    default: [
      { type: 'cloudinary', label: 'Cloudinary', score: 80 },
      { type: 'openai', label: 'OpenAI', score: 75 },
      { type: 'webhook', label: 'Webhook', score: 70 },
    ],
  };

  // Extract node type from ID (e.g., "webhook_123456" -> "webhook")
  const nodeType = sourceNodeId.split('_')[0];
  return recommendations[nodeType] || recommendations.default;
};

const allNodes = [
  { type: 'webhook', label: 'Webhook', icon: '🔗' },
  { type: 'slack', label: 'Slack', icon: '💬' },
  { type: 'cloudinary', label: 'Cloudinary', icon: '☁️' },
  { type: 'openai', label: 'OpenAI', icon: '🤖' },
  { type: 'google-drive', label: 'Google Drive', icon: '📁' },
];

export default function SmartConnectionMenu({
  x,
  y,
  sourceNodeId,
  onSelectNode,
  onClose,
}: SmartConnectionMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [showAll, setShowAll] = useState(false);
  const recommendedNodes = getRecommendedNodes(sourceNodeId);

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

  // Adjust position to prevent overflow
  const adjustedPosition = {
    left: Math.min(x, window.innerWidth - 280),
    top: Math.min(y, window.innerHeight - 400),
  };

  return (
    <div
      ref={menuRef}
      className="absolute z-[10001] bg-white rounded-lg shadow-2xl border border-gray-200 overflow-hidden animate-in fade-in-0 zoom-in-95 duration-150"
      style={adjustedPosition}
    >
      {/* Header */}
      <div className="px-4 py-3 bg-gradient-to-r from-blue-500 to-purple-500 text-white">
        <h3 className="font-semibold flex items-center gap-2">
          <span className="text-lg">🎯</span>
          Recommended Nodes
        </h3>
      </div>

      {/* Recommended Nodes */}
      <div className="p-2">
        {recommendedNodes.map((node) => (
          <button
            key={node.type}
            onClick={() => onSelectNode(node.type)}
            className="w-full px-3 py-2 flex items-center justify-between hover:bg-blue-50 rounded-lg transition-colors group"
          >
            <div className="flex items-center gap-3">
              <Star size={16} className="text-yellow-500 fill-yellow-500" />
              <span className="font-medium">{node.label}</span>
            </div>
            <span className="text-xs text-gray-500 group-hover:text-blue-600">
              {node.score}% match
            </span>
          </button>
        ))}
      </div>

      <div className="border-t border-gray-200" />

      {/* Other Nodes */}
      <div className="p-2">
        <button
          onClick={() => setShowAll(!showAll)}
          className="w-full px-3 py-2 text-sm text-gray-600 hover:text-gray-900 flex items-center justify-between hover:bg-gray-50 rounded-lg"
        >
          <span>Other Nodes</span>
          <ChevronRight
            size={14}
            className={`transform transition-transform ${showAll ? 'rotate-90' : ''}`}
          />
        </button>

        {showAll && (
          <div className="mt-1 space-y-1">
            {allNodes
              .filter((node) => !recommendedNodes.some((r) => r.type === node.type))
              .map((node) => (
                <button
                  key={node.type}
                  onClick={() => onSelectNode(node.type)}
                  className="w-full px-3 py-2 text-sm flex items-center gap-2 hover:bg-gray-50 rounded-lg transition-colors text-left"
                >
                  <span>{node.icon}</span>
                  <span>{node.label}</span>
                </button>
              ))}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="px-4 py-2 bg-gray-50 border-t border-gray-200">
        <p className="text-xs text-gray-500">
          💡 Tip: Connections will be created automatically
        </p>
      </div>
    </div>
  );
}