import { 
  Table, 
  TableHeader, 
  TableColumn, 
  TableBody, 
  TableRow, 
  TableCell,
  Chip,
  Button,
  Dropdown,
  DropdownTrigger,
  DropdownMenu,
  DropdownItem,
  Spinner,
} from '@heroui/react';
import { 
  MoreVertical, 
  Eye, 
  X, 
  RotateCw,
  Clock,
  CheckCircle,
  AlertCircle,
  Loader,
  XCircle,
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { useNavigate } from 'react-router';
import type { components } from '../../../lib/api-client/types';

type Execution = components['schemas']['V1.Execution'];
type ExecutionStatus = components['schemas']['V1.ExecutionStatus'];

interface ExecutionListProps {
  executions: Execution[];
  isLoading?: boolean;
  onCancel?: (id: string) => void;
  onRetry?: (id: string) => void;
  showWorkflowName?: boolean;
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

export function ExecutionList({ 
  executions, 
  isLoading = false,
  onCancel,
  onRetry,
  showWorkflowName = true,
}: ExecutionListProps) {
  const navigate = useNavigate();

  const columns = [
    { key: 'id', label: 'Execution ID' },
    ...(showWorkflowName ? [{ key: 'workflow', label: 'Workflow' }] : []),
    { key: 'status', label: 'Status' },
    { key: 'startTime', label: 'Started' },
    { key: 'duration', label: 'Duration' },
    { key: 'actions', label: 'Actions' },
  ];

  const formatDuration = (startTime: string, endTime?: string | null) => {
    if (!endTime) {
      return 'Running...';
    }
    const start = new Date(startTime);
    const end = new Date(endTime);
    const durationMs = end.getTime() - start.getTime();
    
    if (durationMs < 1000) {
      return `${durationMs}ms`;
    } else if (durationMs < 60000) {
      return `${(durationMs / 1000).toFixed(1)}s`;
    } else {
      return `${Math.floor(durationMs / 60000)}m ${((durationMs % 60000) / 1000).toFixed(0)}s`;
    }
  };

  const renderCell = (execution: Execution, columnKey: string) => {
    switch (columnKey) {
      case 'id':
        return (
          <div className="flex flex-col gap-1">
            <span className="font-mono text-xs">{execution.id}</span>
          </div>
        );
      
      case 'workflow':
        return (
          <div className="flex flex-col">
            <span className="font-medium">{execution.workflowId}</span>
          </div>
        );
      
      case 'status':
        const statusInfo = statusConfig[execution.status];
        const Icon = statusInfo.icon;
        return (
          <Chip
            color={statusInfo.color}
            size="sm"
            variant="flat"
            startContent={
              execution.status === 'processing' ? (
                <Spinner size="sm" className="w-3 h-3" />
              ) : (
                <Icon className="w-3 h-3" />
              )
            }
          >
            {statusInfo.label}
          </Chip>
        );
      
      case 'startTime':
        return (
          <span className="text-sm text-gray-600">
            {formatDistanceToNow(new Date(execution.startedAt), { addSuffix: true })}
          </span>
        );
      
      case 'duration':
        return (
          <span className="text-sm text-gray-600">
            {formatDuration(execution.startedAt, execution.completedAt)}
          </span>
        );
      
      case 'actions':
        return (
          <div className="relative flex items-center gap-2">
            <Button
              isIconOnly
              size="sm"
              variant="light"
              onPress={() => navigate(`/executions/${execution.id}`)}
            >
              <Eye className="w-4 h-4" />
            </Button>
            
            <Dropdown>
              <DropdownTrigger>
                <Button 
                  isIconOnly 
                  size="sm" 
                  variant="light"
                >
                  <MoreVertical className="w-4 h-4" />
                </Button>
              </DropdownTrigger>
              <DropdownMenu aria-label="Execution actions">
                <DropdownItem
                  key="view"
                  startContent={<Eye className="w-4 h-4" />}
                  onPress={() => navigate(`/executions/${execution.id}`)}
                >
                  View Details
                </DropdownItem>
                {execution.status === 'processing' ? (
                  <DropdownItem
                    key="cancel"
                    color="warning"
                    startContent={<X className="w-4 h-4" />}
                    onPress={() => onCancel?.(execution.id)}
                  >
                    Cancel
                  </DropdownItem>
                ) : null}
                {execution.status === 'failed' ? (
                  <DropdownItem
                    key="retry"
                    color="primary"
                    startContent={<RotateCw className="w-4 h-4" />}
                    onPress={() => onRetry?.(execution.id)}
                  >
                    Retry
                  </DropdownItem>
                ) : null}
              </DropdownMenu>
            </Dropdown>
          </div>
        );
      
      default:
        return null;
    }
  };

  if (isLoading && executions.length === 0) {
    return (
      <div className="flex justify-center items-center h-64">
        <Spinner size="lg" label="Loading executions..." />
      </div>
    );
  }

  if (executions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-gray-500">
        <AlertCircle className="w-12 h-12 mb-4" />
        <p>No executions found</p>
      </div>
    );
  }

  return (
    <Table aria-label="Execution list">
      <TableHeader>
        {columns.map(column => (
          <TableColumn key={column.key}>
            {column.label}
          </TableColumn>
        ))}
      </TableHeader>
      <TableBody>
        {executions.map(execution => (
          <TableRow key={execution.id}>
            {columns.map(column => (
              <TableCell key={column.key}>
                {renderCell(execution, column.key)}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}