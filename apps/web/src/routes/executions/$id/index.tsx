import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router';
import { 
  Breadcrumbs, 
  BreadcrumbItem,
  Button,
  Tabs,
  Tab,
  Card,
  CardBody,
  Spinner,
} from '@heroui/react';
import { 
  ArrowLeft,
  Home,
  Activity,
  Terminal,
  FileJson,
  RefreshCw,
} from 'lucide-react';
import { useExecutionStore } from '../../../stores/executionStore';
import { ExecutionDetail } from '../components/ExecutionDetail';
import { ExecutionLogs } from '../components/ExecutionLogs';
import type { components } from '../../../lib/api-client/types';

type ExecutionStep = components['schemas']['V1.ExecutionStep'];

export default function ExecutionDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const {
    currentExecution,
    executionSteps,
    executionLogs,
    isLoadingDetail,
    isLoadingLogs,
    error,
    loadExecution,
    loadExecutionLogs,
    cancelExecution,
    retryExecution,
    clearCurrentExecution,
  } = useExecutionStore();

  const [selectedTab, setSelectedTab] = useState('overview');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isPerformingAction, setIsPerformingAction] = useState(false);

  useEffect(() => {
    if (id) {
      // Load initial data
      loadExecution(id);
      loadExecutionLogs(id);

      // Set up polling for real-time updates
      const pollInterval = setInterval(() => {
        if (currentExecution?.status === 'processing' || currentExecution?.status === 'queued') {
          loadExecution(id);
          loadExecutionLogs(id);
        }
      }, 5000); // Poll every 5 seconds for active executions

      return () => {
        clearInterval(pollInterval);
        clearCurrentExecution();
      };
    }
  }, [id]);

  const handleRefresh = async () => {
    if (!id) return;
    setIsRefreshing(true);
    await Promise.all([
      loadExecution(id),
      loadExecutionLogs(id),
    ]);
    setIsRefreshing(false);
  };

  const handleCancel = async () => {
    if (!id) return;
    setIsPerformingAction(true);
    await cancelExecution(id);
    setIsPerformingAction(false);
  };

  const handleRetry = async () => {
    if (!id) return;
    setIsPerformingAction(true);
    await retryExecution(id);
    setIsPerformingAction(false);
  };

  const renderStepData = (step: ExecutionStep) => {
    return (
      <Card>
        <CardBody>
          <div className="space-y-4">
            <div>
              <h4 className="font-semibold mb-2">Step Information</h4>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div>
                  <span className="text-gray-500">Node ID:</span> {step.nodeId}
                </div>
                <div>
                  <span className="text-gray-500">Status:</span> {step.status}
                </div>
                <div>
                  <span className="text-gray-500">Started:</span> {step.startedAt || 'Not started'}
                </div>
                <div>
                  <span className="text-gray-500">Completed:</span> {step.completedAt || 'Not completed'}
                </div>
                {step.startedAt && step.completedAt && (
                  <div>
                    <span className="text-gray-500">Duration:</span> {new Date(step.completedAt).getTime() - new Date(step.startedAt).getTime()}ms
                  </div>
                )}
              </div>
            </div>

            {step.input !== undefined && step.input !== null && (
              <div>
                <h4 className="font-semibold mb-2">Input Data</h4>
                <pre className="bg-gray-50 dark:bg-gray-900 p-3 rounded-lg overflow-x-auto text-sm">
                  {typeof step.input === 'string' ? step.input : JSON.stringify(step.input, null, 2)}
                </pre>
              </div>
            )}

            {step.output !== undefined && step.output !== null && (
              <div>
                <h4 className="font-semibold mb-2">Output Data</h4>
                <pre className="bg-gray-50 dark:bg-gray-900 p-3 rounded-lg overflow-x-auto text-sm">
                  {typeof step.output === 'string' ? step.output : JSON.stringify(step.output, null, 2)}
                </pre>
              </div>
            )}

            {step.error && (
              <div>
                <h4 className="font-semibold mb-2 text-red-600">Error</h4>
                <pre className="bg-red-50 dark:bg-red-950 p-3 rounded-lg overflow-x-auto text-sm text-red-600">
                  {step.error}
                </pre>
              </div>
            )}
          </div>
        </CardBody>
      </Card>
    );
  };

  if (isLoadingDetail && !currentExecution) {
    return (
      <div className="flex justify-center items-center h-screen">
        <Spinner size="lg" label="Loading execution details..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="container mx-auto p-4 max-w-7xl">
        <Card>
          <CardBody>
            <div className="text-center">
              <p className="text-red-600 mb-4">{error}</p>
              <Button
                color="primary"
                onPress={() => navigate('/executions')}
                startContent={<ArrowLeft className="w-4 h-4" />}
              >
                Back to Executions
              </Button>
            </div>
          </CardBody>
        </Card>
      </div>
    );
  }

  if (!currentExecution) {
    return null;
  }

  return (
    <div className="container mx-auto p-4 max-w-7xl space-y-4">
      {/* Header with Breadcrumbs */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <Breadcrumbs>
          <BreadcrumbItem startContent={<Home className="w-4 h-4" />} onPress={() => navigate('/')}>
            Home
          </BreadcrumbItem>
          <BreadcrumbItem startContent={<Activity className="w-4 h-4" />} onPress={() => navigate('/executions')}>
            Executions
          </BreadcrumbItem>
          <BreadcrumbItem>{currentExecution.id}</BreadcrumbItem>
        </Breadcrumbs>

        <div className="flex gap-2">
          <Button
            variant="flat"
            onPress={() => navigate('/executions')}
            startContent={<ArrowLeft className="w-4 h-4" />}
          >
            Back
          </Button>
          <Button
            color="primary"
            variant="flat"
            onPress={handleRefresh}
            isLoading={isRefreshing}
            startContent={<RefreshCw className="w-4 h-4" />}
          >
            Refresh
          </Button>
        </div>
      </div>

      {/* Execution Details */}
      <ExecutionDetail
        execution={currentExecution}
        steps={executionSteps}
        onCancel={handleCancel}
        onRetry={handleRetry}
        isLoadingAction={isPerformingAction}
      />

      {/* Tabs for Logs and Step Data */}
      <Card>
        <CardBody>
          <Tabs
            selectedKey={selectedTab}
            onSelectionChange={(key) => setSelectedTab(key as string)}
          >
            <Tab 
              key="logs" 
              title={
                <div className="flex items-center gap-2">
                  <Terminal className="w-4 h-4" />
                  <span>Logs</span>
                </div>
              }
            >
              <div className="mt-4">
                <ExecutionLogs
                  logs={executionLogs}
                  isLoading={isLoadingLogs}
                  autoScroll={currentExecution.status === 'processing'}
                />
              </div>
            </Tab>
            
            <Tab 
              key="steps" 
              title={
                <div className="flex items-center gap-2">
                  <FileJson className="w-4 h-4" />
                  <span>Step Data</span>
                </div>
              }
            >
              <div className="mt-4 space-y-4">
                {executionSteps.length === 0 ? (
                  <div className="text-center text-gray-500 py-8">
                    No step data available
                  </div>
                ) : (
                  executionSteps.map((step, index) => (
                    <div key={`step-${index}`}>
                      <h3 className="font-semibold mb-2">{step.nodeId}</h3>
                      {renderStepData(step)}
                    </div>
                  ))
                )}
              </div>
            </Tab>
          </Tabs>
        </CardBody>
      </Card>
    </div>
  );
}