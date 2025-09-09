import { useEffect, useState } from 'react';
import { 
  Card, 
  CardBody, 
  CardHeader,
  Input,
  Select,
  SelectItem,
  Button,
  Pagination,
  Chip,
} from '@heroui/react';
import { 
  Search, 
  Filter,
  RefreshCw,
  Activity,
  Clock,
  CheckCircle,
  AlertCircle,
} from 'lucide-react';
import { useExecutionStore } from '../../stores/executionStore';
import { ExecutionList } from './components/ExecutionList';
import type { components } from '../../lib/api-client/types';

type ExecutionStatus = components['schemas']['V1.ExecutionStatus'];

export default function ExecutionsPage() {
  const {
    executions,
    filters,
    pagination,
    isLoading,
    error,
    loadExecutions,
    setFilters,
    setPagination,
    cancelExecution,
    retryExecution,
    startPolling,
    stopPolling,
  } = useExecutionStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<ExecutionStatus | 'all'>('all');
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Load executions on mount and when filters/pagination change
  useEffect(() => {
    loadExecutions();
  }, [filters, pagination.page, pagination.limit]);

  // Set up polling for real-time updates
  useEffect(() => {
    startPolling(() => {
      loadExecutions();
    }, 30000); // Poll every 30 seconds

    return () => {
      stopPolling();
    };
  }, []);

  const handleSearch = () => {
    setFilters({
      workflowId: searchQuery || undefined,
    });
  };

  const handleStatusChange = (keys: Set<string>) => {
    const status = Array.from(keys)[0] as ExecutionStatus | 'all';
    setSelectedStatus(status);
    setFilters({
      status: status === 'all' ? undefined : status,
    });
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await loadExecutions();
    setIsRefreshing(false);
  };

  const handlePageChange = (page: number) => {
    setPagination(page, pagination.limit);
  };

  const handleCancelExecution = async (id: string) => {
    await cancelExecution(id);
  };

  const handleRetryExecution = async (id: string) => {
    await retryExecution(id);
  };

  // Calculate statistics
  const stats = {
    total: pagination.total,
    completed: executions.filter(e => e.status === 'completed').length,
    failed: executions.filter(e => e.status === 'failed').length,
    processing: executions.filter(e => e.status === 'processing').length,
  };

  const totalPages = Math.ceil(pagination.total / pagination.limit);

  return (
    <div className="container mx-auto p-4 max-w-7xl space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold">Workflow Executions</h1>
          <p className="text-gray-600">Monitor and manage your workflow execution history</p>
        </div>
        <Button
          color="primary"
          variant="flat"
          startContent={<RefreshCw className="w-4 h-4" />}
          onPress={handleRefresh}
          isLoading={isRefreshing}
        >
          Refresh
        </Button>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardBody className="flex flex-row items-center gap-2 p-4">
            <div className="p-2 bg-blue-100 rounded-lg">
              <Activity className="w-5 h-5 text-blue-600" />
            </div>
            <div className="flex-1">
              <p className="text-sm text-gray-600">Total Executions</p>
              <p className="text-2xl font-bold">{stats.total}</p>
            </div>
          </CardBody>
        </Card>
        
        <Card>
          <CardBody className="flex flex-row items-center gap-2 p-4">
            <div className="p-2 bg-green-100 rounded-lg">
              <CheckCircle className="w-5 h-5 text-green-600" />
            </div>
            <div className="flex-1">
              <p className="text-sm text-gray-600">Completed</p>
              <p className="text-2xl font-bold">{stats.completed}</p>
            </div>
          </CardBody>
        </Card>
        
        <Card>
          <CardBody className="flex flex-row items-center gap-2 p-4">
            <div className="p-2 bg-red-100 rounded-lg">
              <AlertCircle className="w-5 h-5 text-red-600" />
            </div>
            <div className="flex-1">
              <p className="text-sm text-gray-600">Failed</p>
              <p className="text-2xl font-bold">{stats.failed}</p>
            </div>
          </CardBody>
        </Card>
        
        <Card>
          <CardBody className="flex flex-row items-center gap-2 p-4">
            <div className="p-2 bg-yellow-100 rounded-lg">
              <Clock className="w-5 h-5 text-yellow-600" />
            </div>
            <div className="flex-1">
              <p className="text-sm text-gray-600">Processing</p>
              <p className="text-2xl font-bold">{stats.processing}</p>
            </div>
          </CardBody>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Filter className="w-5 h-5" />
            <h2 className="text-lg font-semibold">Filters</h2>
          </div>
        </CardHeader>
        <CardBody>
          <div className="flex flex-col sm:flex-row gap-4">
            <Input
              placeholder="Search by workflow ID..."
              value={searchQuery}
              onValueChange={setSearchQuery}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              startContent={<Search className="w-4 h-4" />}
              className="flex-1"
            />
            
            <Select
              label="Status"
              selectedKeys={[selectedStatus]}
              onSelectionChange={(keys) => handleStatusChange(keys as Set<string>)}
              className="w-48"
            >
              <SelectItem key="all">All Status</SelectItem>
              <SelectItem key="queued">Queued</SelectItem>
              <SelectItem key="processing">Processing</SelectItem>
              <SelectItem key="completed">Completed</SelectItem>
              <SelectItem key="failed">Failed</SelectItem>
              <SelectItem key="cancelled">Cancelled</SelectItem>
            </Select>

            <Button
              color="primary"
              onPress={handleSearch}
              startContent={<Search className="w-4 h-4" />}
            >
              Search
            </Button>
          </div>
        </CardBody>
      </Card>

      {/* Execution List */}
      <Card>
        <CardHeader>
          <div className="flex justify-between items-center w-full">
            <h2 className="text-lg font-semibold">Execution History</h2>
            {executions.length > 0 && (
              <Chip size="sm" variant="flat">
                Showing {executions.length} of {pagination.total}
              </Chip>
            )}
          </div>
        </CardHeader>
        <CardBody className="p-0">
          {error && (
            <div className="p-4 bg-red-50 text-red-600 border border-red-200 rounded m-4">
              <p className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                {error}
              </p>
            </div>
          )}
          
          <ExecutionList
            executions={executions}
            isLoading={isLoading}
            onCancel={handleCancelExecution}
            onRetry={handleRetryExecution}
          />
        </CardBody>
      </Card>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex justify-center">
          <Pagination
            total={totalPages}
            page={pagination.page}
            onChange={handlePageChange}
            showControls
          />
        </div>
      )}
    </div>
  );
}