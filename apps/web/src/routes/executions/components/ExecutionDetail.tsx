import { useMemo } from 'react';
import { ReactFlow, Background, Controls, MiniMap } from '@xyflow/react';
import type { Node, Edge } from '@xyflow/react';
import { Card, CardBody, CardHeader, Chip, Button, Progress } from '@heroui/react';
import { 
  Clock,
  CheckCircle,
  AlertCircle,
  Loader,
  XCircle,
  Calendar,
  Activity,
  RotateCw,
  X,
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import type { components } from '../../../lib/api-client/types';

import '@xyflow/react/dist/style.css';

type Execution = components['schemas']['V1.Execution'];
type ExecutionStep = components['schemas']['V1.ExecutionStep'];
type ExecutionStatus = components['schemas']['V1.ExecutionStatus'];

interface ExecutionDetailProps {
  execution: Execution;
  steps: ExecutionStep[];
  onCancel?: () => void;
  onRetry?: () => void;
  isLoadingAction?: boolean;
}

const statusConfig: Record<ExecutionStatus, { color: any; icon: any; label: string }> = {
  'queued': { 
    color: 'default', 
    icon: Clock,
    label: 'Queued' 
  },
  'processing': { 
    color: 'primary', 
    icon: Loader,
    label: 'Processing' 
  },
  'completed': { 
    color: 'success', 
    icon: CheckCircle,
    label: 'Completed' 
  },
  'failed': { 
    color: 'danger', 
    icon: AlertCircle,
    label: 'Failed' 
  },
  'cancelled': { 
    color: 'warning', 
    icon: XCircle,
    label: 'Cancelled' 
  },
};

const stepStatusColors = {
  'queued': '#9CA3AF',
  'processing': '#3B82F6',
  'completed': '#10B981',
  'failed': '#EF4444',
  'cancelled': '#FBBF24',
};

export function ExecutionDetail({
  execution,
  steps,
  onCancel,
  onRetry,
  isLoadingAction = false,
}: ExecutionDetailProps) {
  const statusInfo = statusConfig[execution.status];
  const StatusIcon = statusInfo.icon;

  // Convert steps to React Flow nodes and edges
  const { nodes, edges } = useMemo(() => {
    const flowNodes: Node[] = [];
    const flowEdges: Edge[] = [];
    
    // Create a map to track node positions
    const nodePositions = new Map<string, { x: number; y: number }>();
    let currentY = 0;
    
    // Sort steps by start time
    const sortedSteps = [...steps].sort((a, b) => {
      return new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime();
    });

    sortedSteps.forEach((step, index) => {
      const x = 250;
      const y = currentY;
      const stepId = `step-${index}`;
      
      nodePositions.set(stepId, { x, y });
      
      const isCurrentlyRunning = step.status === 'processing';
      
      // Calculate duration if both startedAt and completedAt exist
      let duration: number | undefined;
      if (step.startedAt && step.completedAt) {
        duration = new Date(step.completedAt).getTime() - new Date(step.startedAt).getTime();
      }
      
      flowNodes.push({
        id: stepId,
        position: { x, y },
        data: { 
          label: (
            <div className="flex flex-col items-center gap-1 p-2">
              <div className="flex items-center gap-2">
                {isCurrentlyRunning && (
                  <Loader className="w-4 h-4 animate-spin" />
                )}
                <span className="font-medium">{step.nodeId}</span>
              </div>
              <Chip size="sm" color={
                step.status === 'completed' ? 'success' :
                step.status === 'failed' ? 'danger' :
                step.status === 'processing' ? 'primary' :
                'default'
              }>
                {step.status}
              </Chip>
              {duration && (
                <span className="text-xs text-gray-500">
                  {duration}ms
                </span>
              )}
            </div>
          ),
        },
        type: 'default',
        style: {
          background: stepStatusColors[step.status] || '#F3F4F6',
          color: step.status === 'completed' || step.status === 'failed' ? 'white' : 'black',
          border: isCurrentlyRunning ? '2px solid #3B82F6' : '1px solid #D1D5DB',
          borderRadius: '8px',
          width: 180,
          animation: isCurrentlyRunning ? 'pulse 2s infinite' : undefined,
        },
      });
      
      // Create edge from previous node
      if (index > 0) {
        const previousStepId = `step-${index - 1}`;
        flowEdges.push({
          id: `${previousStepId}-${stepId}`,
          source: previousStepId,
          target: stepId,
          type: 'smoothstep',
          animated: step.status === 'processing',
          style: {
            stroke: step.status === 'processing' ? '#3B82F6' : '#9CA3AF',
            strokeWidth: 2,
          },
        });
      }
      
      currentY += 120;
    });
    
    return { nodes: flowNodes, edges: flowEdges };
  }, [steps]);

  const formatDuration = () => {
    if (!execution.completedAt) {
      return 'Running...';
    }
    const start = new Date(execution.startedAt);
    const end = new Date(execution.completedAt);
    const durationMs = end.getTime() - start.getTime();
    
    if (durationMs < 1000) {
      return `${durationMs}ms`;
    } else if (durationMs < 60000) {
      return `${(durationMs / 1000).toFixed(1)}s`;
    } else {
      return `${Math.floor(durationMs / 60000)}m ${((durationMs % 60000) / 1000).toFixed(0)}s`;
    }
  };

  const completedSteps = steps.filter(s => s.status === 'completed').length;
  const totalSteps = steps.length;
  const progressPercentage = totalSteps > 0 ? (completedSteps / totalSteps) * 100 : 0;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div className="flex items-center gap-4">
            <h2 className="text-xl font-bold">Execution Details</h2>
            <Chip
              color={statusInfo.color}
              size="md"
              variant="flat"
              startContent={
                execution.status === 'processing' ? (
                  <Loader className="w-4 h-4 animate-spin" />
                ) : (
                  <StatusIcon className="w-4 h-4" />
                )
              }
            >
              {statusInfo.label}
            </Chip>
          </div>
          <div className="flex gap-2">
            {execution.status === 'processing' && onCancel && (
              <Button
                color="warning"
                variant="flat"
                size="sm"
                onPress={onCancel}
                isLoading={isLoadingAction}
                startContent={<X className="w-4 h-4" />}
              >
                Cancel
              </Button>
            )}
            {execution.status === 'failed' && onRetry && (
              <Button
                color="primary"
                variant="flat"
                size="sm"
                onPress={onRetry}
                isLoading={isLoadingAction}
                startContent={<RotateCw className="w-4 h-4" />}
              >
                Retry
              </Button>
            )}
          </div>
        </CardHeader>
        <CardBody>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="flex flex-col">
              <span className="text-sm text-gray-500 flex items-center gap-1">
                <Activity className="w-4 h-4" />
                Execution ID
              </span>
              <span className="font-mono text-sm">{execution.id}</span>
            </div>
            <div className="flex flex-col">
              <span className="text-sm text-gray-500 flex items-center gap-1">
                <Calendar className="w-4 h-4" />
                Started
              </span>
              <span className="text-sm">
                {formatDistanceToNow(new Date(execution.startedAt), { addSuffix: true })}
              </span>
            </div>
            <div className="flex flex-col">
              <span className="text-sm text-gray-500 flex items-center gap-1">
                <Clock className="w-4 h-4" />
                Duration
              </span>
              <span className="text-sm">{formatDuration()}</span>
            </div>
            <div className="flex flex-col">
              <span className="text-sm text-gray-500">Progress</span>
              <div className="flex items-center gap-2">
                <Progress 
                  size="sm" 
                  value={progressPercentage} 
                  color={execution.status === 'failed' ? 'danger' : 'primary'}
                  className="max-w-md"
                />
                <span className="text-sm">{completedSteps}/{totalSteps}</span>
              </div>
            </div>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <h3 className="text-lg font-semibold">Workflow Execution Flow</h3>
        </CardHeader>
        <CardBody className="p-0">
          <div style={{ width: '100%', height: '500px' }}>
            <ReactFlow
              nodes={nodes}
              edges={edges}
              fitView
              fitViewOptions={{ padding: 0.2 }}
            >
              <Background />
              <Controls />
              <MiniMap />
            </ReactFlow>
          </div>
        </CardBody>
      </Card>

      <style>{`
        @keyframes pulse {
          0%, 100% {
            box-shadow: 0 0 0 0 rgba(59, 130, 246, 0.7);
          }
          50% {
            box-shadow: 0 0 0 10px rgba(59, 130, 246, 0);
          }
        }
      `}</style>
    </div>
  );
}