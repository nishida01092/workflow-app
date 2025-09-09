import { Link, useNavigate } from 'react-router';
import { Button } from '@heroui/react';
import { useState } from 'react';
import { workflowsApi } from '../lib/api-client';

export default function HomePage() {
  const navigate = useNavigate();
  const [isCreating, setIsCreating] = useState(false);

  const handleCreateNew = async () => {
    setIsCreating(true);
    try {
      const newWorkflow = await workflowsApi.create({
        name: '新しいワークフロー',
        description: '',
        nodes: [],
        edges: [],
        config: {
          maxExecutionTime: 300,
          retryAttempts: 3,
        },
        status: 'draft',
      });
      navigate(`/workflows/${newWorkflow.id}?mode=new`);
    } catch (err) {
      console.error('Failed to create workflow:', err);
      alert('ワークフローの作成に失敗しました');
      setIsCreating(false);
    }
  };

  return (
    <div className="container mx-auto p-8">
      <h1 className="text-4xl font-bold mb-8">Workflow App - No-Code Image Processing</h1>
      <div className="space-y-4">
        <p className="text-lg text-default-600">
          Build powerful image processing workflows without writing code.
        </p>
        <div className="flex gap-4">
          <Button as={Link} to="/workflows" color="primary" size="lg">
            View Workflows
          </Button>
          <Button variant="bordered" size="lg" onPress={handleCreateNew} isLoading={isCreating}>
            {isCreating ? 'Creating...' : 'Create New Workflow'}
          </Button>
        </div>
      </div>
    </div>
  );
}
