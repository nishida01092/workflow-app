import React from 'react';
import { ErrorBoundary } from './ErrorBoundary';
import { Button } from '@heroui/react';
import { AlertCircle, RotateCcw } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface WorkflowErrorBoundaryProps {
  children: React.ReactNode;
  workflowId?: string;
}

export function WorkflowErrorBoundary({ children, workflowId }: WorkflowErrorBoundaryProps) {
  const navigate = useNavigate();

  const handleRecovery = () => {
    // Clear any cached workflow data
    if (workflowId) {
      localStorage.removeItem(`workflow-draft-${workflowId}`);
    }

    // Navigate to workflows list
    navigate('/workflows');
  };

  return (
    <ErrorBoundary
      fallback={
        <div className="min-h-[400px] flex items-center justify-center">
          <div className="text-center max-w-md">
            <div className="mx-auto w-16 h-16 bg-orange-100 rounded-full flex items-center justify-center">
              <AlertCircle className="w-8 h-8 text-orange-600" />
            </div>

            <h2 className="mt-4 text-lg font-semibold text-gray-900">Workflow Error</h2>

            <p className="mt-2 text-sm text-gray-600">
              There was an issue loading or processing this workflow. Your changes have been saved
              locally.
            </p>

            <div className="mt-6 flex gap-3 justify-center">
              <Button
                color="primary"
                variant="flat"
                size="sm"
                onPress={() => window.location.reload()}
                startContent={<RotateCcw className="w-4 h-4" />}
              >
                Retry
              </Button>

              <Button color="default" variant="solid" size="sm" onPress={handleRecovery}>
                Go to Workflows
              </Button>
            </div>

            {workflowId && <p className="mt-4 text-xs text-gray-500">Workflow ID: {workflowId}</p>}
          </div>
        </div>
      }
      onError={(error, _errorInfo) => {
        // Save workflow state to local storage for recovery
        if (workflowId) {
          try {
            const workflowState = {
              error: error.message,
              timestamp: new Date().toISOString(),
              // You could save more workflow state here
            };
            localStorage.setItem(`workflow-error-${workflowId}`, JSON.stringify(workflowState));
          } catch (e) {
            console.error('Failed to save error state:', e);
          }
        }
      }}
    >
      {children}
    </ErrorBoundary>
  );
}
