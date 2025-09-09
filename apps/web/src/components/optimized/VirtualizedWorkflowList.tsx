import { memo, useCallback, useMemo, useRef, useEffect, useState } from 'react';
import { useVirtualScroll } from '../../hooks/use-performance';
import type { components } from '../../lib/api-client/types';
import { throttle } from '../../utils/performance';

type Workflow = components['schemas']['V1.Workflow'];

interface VirtualizedWorkflowListProps {
  workflows: Workflow[];
  onWorkflowClick: (workflow: Workflow) => void;
  containerHeight: number;
  isLoading?: boolean;
}

const ITEM_HEIGHT = 80; // Height of each workflow row
const OVERSCAN = 5; // Number of items to render outside visible area

export const VirtualizedWorkflowList = memo(function VirtualizedWorkflowList({
  workflows,
  onWorkflowClick,
  containerHeight,
  isLoading = false,
}: VirtualizedWorkflowListProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [isScrolling, setIsScrolling] = useState(false);
  const scrollTimeoutRef = useRef<NodeJS.Timeout | undefined>(undefined);

  const {
    visibleItems,
    totalHeight,
    offsetY,
    handleScroll: baseHandleScroll,
  } = useVirtualScroll({
    items: workflows,
    itemHeight: ITEM_HEIGHT,
    containerHeight,
    overscan: OVERSCAN,
  });

  // Optimized scroll handler with throttling
  const handleScroll = useCallback(
    throttle((e: React.UIEvent<HTMLDivElement>) => {
      baseHandleScroll(e);
      setIsScrolling(true);

      // Clear existing timeout
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
      }

      // Set scrolling to false after scroll ends
      scrollTimeoutRef.current = setTimeout(() => {
        setIsScrolling(false);
      }, 150);
    }, 16), // ~60fps
    [baseHandleScroll],
  );

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
      }
    };
  }, []);

  // Loading skeleton
  if (isLoading) {
    return (
      <div className="space-y-2 p-4">
        {Array.from({ length: Math.ceil(containerHeight / ITEM_HEIGHT) }).map((_, i) => (
          <div key={i} className="animate-pulse">
            <div className="h-[76px] bg-gray-200 rounded-lg"></div>
          </div>
        ))}
      </div>
    );
  }

  // Empty state
  if (workflows.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-gray-500">
        <p>No workflows found</p>
      </div>
    );
  }

  return (
    <div
      ref={scrollRef}
      className="overflow-auto"
      style={{
        height: containerHeight,
        contain: 'strict',
        willChange: isScrolling ? 'scroll-position' : 'auto',
      }}
      onScroll={handleScroll}
    >
      <div style={{ height: totalHeight, position: 'relative' }}>
        <div
          style={{
            transform: `translateY(${offsetY}px)`,
            willChange: isScrolling ? 'transform' : 'auto',
          }}
        >
          {visibleItems.map((workflow) => (
            <WorkflowRow
              key={workflow.id}
              workflow={workflow}
              onClick={onWorkflowClick}
              isScrolling={isScrolling}
            />
          ))}
        </div>
      </div>
    </div>
  );
});

interface WorkflowRowProps {
  workflow: Workflow;
  onClick: (workflow: Workflow) => void;
  isScrolling: boolean;
}

const WorkflowRow = memo(function WorkflowRow({
  workflow,
  onClick,
  isScrolling,
}: WorkflowRowProps) {
  const handleClick = useCallback(() => {
    onClick(workflow);
  }, [onClick, workflow]);

  const statusColor = useMemo(() => {
    switch (workflow.status) {
      case 'active':
        return 'text-green-600 bg-green-100';
      case 'inactive':
        return 'text-gray-600 bg-gray-100';
      case 'draft':
        return 'text-yellow-600 bg-yellow-100';
      default:
        return 'text-gray-600 bg-gray-100';
    }
  }, [workflow.status]);

  // Render simplified content while scrolling for better performance
  if (isScrolling) {
    return (
      <div
        className="flex items-center justify-between p-4 border-b border-gray-200 cursor-pointer"
        style={{ height: ITEM_HEIGHT }}
        onClick={handleClick}
      >
        <div className="flex-1">
          <div className="h-5 bg-gray-200 rounded w-48 mb-2"></div>
          <div className="h-4 bg-gray-100 rounded w-64"></div>
        </div>
        <div className="flex items-center gap-4">
          <div className="h-6 bg-gray-200 rounded-full w-20"></div>
          <div className="h-4 bg-gray-100 rounded w-24"></div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="flex items-center justify-between p-4 border-b border-gray-200 hover:bg-gray-50 cursor-pointer transition-colors"
      style={{ height: ITEM_HEIGHT }}
      onClick={handleClick}
    >
      <div className="flex-1">
        <h3 className="text-lg font-medium text-gray-900">{workflow.name}</h3>
        <p className="text-sm text-gray-500 line-clamp-1">{workflow.description}</p>
      </div>
      <div className="flex items-center gap-4">
        <span className={`px-3 py-1 text-sm font-medium rounded-full ${statusColor}`}>
          {workflow.status}
        </span>
        <div className="text-sm text-gray-500">
          {new Date(workflow.updatedAt).toLocaleDateString()}
        </div>
      </div>
    </div>
  );
});

// Export utilities for performance monitoring
export const VirtualizedWorkflowListUtils = {
  getEstimatedMemoryUsage: (workflowCount: number) => {
    // Estimate memory usage based on workflow count
    const baseMemory = 1024; // 1KB base
    const perItemMemory = 512; // 512 bytes per workflow
    return baseMemory + workflowCount * perItemMemory;
  },

  getOptimalOverscan: (containerHeight: number) => {
    // Calculate optimal overscan based on container height
    const itemsVisible = Math.ceil(containerHeight / ITEM_HEIGHT);
    return Math.min(Math.max(3, Math.floor(itemsVisible * 0.5)), 10);
  },
};
