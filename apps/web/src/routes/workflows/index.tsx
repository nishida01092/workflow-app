import { useNavigate } from 'react-router';
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  Chip,
  Input,
  Select,
  SelectItem,
  Pagination,
  Checkbox,
  Dropdown,
  DropdownTrigger,
  DropdownMenu,
  DropdownItem,
} from '@heroui/react';
import { useEffect, useState, useMemo } from 'react';
import { workflowsApi } from '../../lib/api-client';
import type { components } from '../../lib/api-client';
import {
  Play,
  Edit,
  Trash2,
  Search,
  Grid,
  List,
  MoreVertical,
  Plus,
  Download,
  Archive,
  Calendar,
  Clock,
  CheckCircle,
  AlertCircle,
  Layers,
} from 'lucide-react';

type Workflow = components['schemas']['V1.Workflow'] & {
  executionCount?: number;
  successRate?: number;
  lastExecutedAt?: string;
  tags?: string[];
};

export default function WorkflowsPage() {
  const navigate = useNavigate();
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  // View and Layout State
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [selectedWorkflows, setSelectedWorkflows] = useState<Set<string>>(new Set());
  const [isSelectMode, setIsSelectMode] = useState(false);

  // Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('updated');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 12;
  const [totalItems, setTotalItems] = useState(0);

  useEffect(() => {
    loadWorkflows();
  }, [currentPage, sortBy, sortOrder]);

  const loadWorkflows = async () => {
    try {
      setLoading(true);
      const response = await workflowsApi.list({
        limit: itemsPerPage,
        page: currentPage,
        sortBy: sortBy,
        sortOrder: sortOrder,
      });

      // Response now follows TypeSpec definition: { data, page, limit, total, totalPages }
      const { data: workflows = [], total = 0 } = response || {};

      // Ensure workflows is an array before mapping
      if (!Array.isArray(workflows)) {
        console.error('Workflows data is not an array:', workflows);
        setError('Invalid response format from API');
        setWorkflows([]);
        return;
      }

      // Simulate additional data for demo purposes
      const enrichedWorkflows = workflows.map((workflow) => ({
        ...workflow,
        executionCount: Math.floor(Math.random() * 1000),
        successRate: Math.floor(Math.random() * 100),
        lastExecutedAt: new Date(
          Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000,
        ).toISOString(),
        tags: ['image-processing', 'automation'].slice(0, Math.floor(Math.random() * 2) + 1),
      }));

      setWorkflows(enrichedWorkflows);
      setTotalItems(total); // Use actual total from API
    } catch (err) {
      console.error('Error loading workflows:', err);
      setError(err instanceof Error ? err.message : 'Failed to load workflows');
      setWorkflows([]); // Set empty array on error
    } finally {
      setLoading(false);
    }
  };

  // Filtered workflows based on search and status
  const filteredWorkflows = useMemo(() => {
    let filtered = workflows;

    // Apply status filter
    if (statusFilter !== 'all') {
      filtered = filtered.filter((workflow) => workflow.status === statusFilter);
    }

    // Apply search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (workflow) =>
          workflow.name.toLowerCase().includes(query) ||
          workflow.description?.toLowerCase().includes(query) ||
          workflow.tags?.some((tag) => tag.toLowerCase().includes(query)),
      );
    }

    return filtered;
  }, [workflows, searchQuery, statusFilter]);

  const handleCreateNew = async () => {
    setIsCreating(true);
    try {
      // Create a new workflow with empty canvas
      const newWorkflow = await workflowsApi.create({
        name: '新しいワークフロー',
        description: '',
        nodes: [],
        edges: [],
        config: {
          maxExecutionTime: 300,
          retryAttempts: 3,
        },
      });

      // Navigate to editor with new workflow ID and mode=new
      navigate(`/workflows/${newWorkflow.id}?mode=new`);
    } catch (err) {
      console.error('Failed to create workflow:', err);
      setError('ワークフローの作成に失敗しました');
      setIsCreating(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this workflow?')) return;

    // Optimistic update: immediately remove from UI
    const workflowToDelete = workflows.find(w => w.id === id);
    const updatedWorkflows = workflows.filter(w => w.id !== id);
    setWorkflows(updatedWorkflows);

    try {
      await workflowsApi.delete(id);
      // Success: no need to reload, optimistic update was correct
    } catch (err) {
      // If workflow was already deleted (404), treat as success
      if (err instanceof Error && err.message.includes('not found')) {
        return; // Already removed from UI, no need to show error
      }
      
      // For other errors, restore the workflow and show error
      if (workflowToDelete) {
        setWorkflows(workflows); // Restore original list
      }
      console.error('Failed to delete workflow:', err);
      alert('Failed to delete workflow. Please try again.');
    }
  };

  const handleBulkDelete = async () => {
    if (!confirm(`Are you sure you want to delete ${selectedWorkflows.size} workflows?`)) return;

    // Optimistic update: immediately remove selected workflows from UI
    const workflowsToDelete = workflows.filter(w => selectedWorkflows.has(w.id));
    const updatedWorkflows = workflows.filter(w => !selectedWorkflows.has(w.id));
    setWorkflows(updatedWorkflows);
    setSelectedWorkflows(new Set());
    setIsSelectMode(false);
    
    const failedDeletions: string[] = [];
    
    try {
      // Delete workflows one by one
      for (const id of selectedWorkflows) {
        try {
          await workflowsApi.delete(id);
        } catch (err) {
          // If workflow was already deleted (404), treat as success
          if (err instanceof Error && !err.message.includes('not found')) {
            failedDeletions.push(id);
          }
        }
      }
      
      // If some deletions failed, restore those workflows and show error
      if (failedDeletions.length > 0) {
        const failedWorkflows = workflowsToDelete.filter(w => failedDeletions.includes(w.id));
        setWorkflows([...updatedWorkflows, ...failedWorkflows]);
        alert(`Failed to delete ${failedDeletions.length} workflow(s). Please try again.`);
      }
    } catch (err) {
      // Unexpected error, restore all workflows
      setWorkflows([...updatedWorkflows, ...workflowsToDelete]);
      alert('Failed to delete workflows');
    }
  };

  const handleSelectAll = () => {
    if (selectedWorkflows.size === filteredWorkflows.length) {
      setSelectedWorkflows(new Set());
    } else {
      setSelectedWorkflows(new Set(filteredWorkflows.map((w) => w.id)));
    }
  };

  const handleSelectWorkflow = (id: string) => {
    const newSelection = new Set(selectedWorkflows);
    if (newSelection.has(id)) {
      newSelection.delete(id);
    } else {
      newSelection.add(id);
    }
    setSelectedWorkflows(newSelection);
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return '未実行';
    const date = new Date(dateString);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const hours = Math.floor(diff / (1000 * 60 * 60));

    if (hours < 1) return 'たった今';
    if (hours < 24) return `${hours}時間前`;
    if (hours < 48) return '昨日';
    if (hours < 168) return `${Math.floor(hours / 24)}日前`;
    return date.toLocaleDateString('ja-JP');
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'success';
      case 'draft':
        return 'default';
      case 'archived':
        return 'warning';
      default:
        return 'default';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'active':
        return '公開中';
      case 'draft':
        return '下書き';
      case 'archived':
        return 'アーカイブ';
      default:
        return status;
    }
  };

  if (loading && workflows.length === 0) {
    return (
      <div className="container mx-auto p-4 lg:p-8">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
          <div>
            <h1 className="text-3xl font-bold">ワークフロー</h1>
            <p className="text-default-500 mt-1">画像処理ワークフローを管理</p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Card key={i} className="animate-pulse">
              <CardHeader className="pb-2">
                <div className="h-6 bg-default-200 rounded w-3/4"></div>
              </CardHeader>
              <CardBody>
                <div className="h-4 bg-default-200 rounded w-full mb-2"></div>
                <div className="h-4 bg-default-200 rounded w-2/3"></div>
              </CardBody>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (error && workflows.length === 0) {
    return (
      <div className="container mx-auto p-8">
        <Card className="max-w-2xl mx-auto">
          <CardBody className="text-center py-12">
            <div className="mb-4">
              <AlertCircle size={48} className="text-danger mx-auto" />
            </div>
            <h2 className="text-xl font-semibold mb-2">ワークフローの読み込みに失敗しました</h2>
            <p className="text-default-500 mb-6">接続エラー: {error}</p>
            <Button color="primary" onClick={loadWorkflows} startContent={<Play size={18} />}>
              再試行
            </Button>
          </CardBody>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 lg:p-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
        <div>
          <h1 className="text-3xl font-bold">ワークフロー</h1>
          <p className="text-default-500 mt-1">作成したワークフローを管理</p>
        </div>
        <Button
          color="primary"
          size="lg"
          startContent={<Plus size={20} />}
          onPress={handleCreateNew}
          isLoading={isCreating}
        >
          {isCreating ? '作成中...' : '新規作成'}
        </Button>
      </div>

      {/* Filters and Search Bar */}
      <div className="mb-6 space-y-4">
        <div className="flex flex-col lg:flex-row gap-4">
          {/* Search */}
          <Input
            placeholder="ワークフロー名で検索..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            startContent={<Search size={20} />}
            className="flex-1 max-w-md"
            size="lg"
          />

          {/* Filters */}
          <div className="flex flex-wrap gap-2">
            <Select
              label="ステータス"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-40"
              size="sm"
            >
              <SelectItem key="all">すべて</SelectItem>
              <SelectItem key="active">公開中</SelectItem>
              <SelectItem key="draft">下書き</SelectItem>
              <SelectItem key="archived">アーカイブ</SelectItem>
            </Select>

            <Select
              label="並び替え"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="w-40"
              size="sm"
            >
              <SelectItem key="name">名前順</SelectItem>
              <SelectItem key="created">作成日順</SelectItem>
              <SelectItem key="updated">更新日順</SelectItem>
              <SelectItem key="executions">実行回数順</SelectItem>
            </Select>

            <Select
              label="順序"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as 'asc' | 'desc')}
              className="w-32"
              size="sm"
            >
              <SelectItem key="asc">昇順</SelectItem>
              <SelectItem key="desc">降順</SelectItem>
            </Select>
          </div>

          {/* View Mode Toggle */}
          <div className="flex gap-2">
            <Button
              isIconOnly
              variant={viewMode === 'grid' ? 'solid' : 'flat'}
              color={viewMode === 'grid' ? 'primary' : 'default'}
              onPress={() => setViewMode('grid')}
            >
              <Grid size={20} />
            </Button>
            <Button
              isIconOnly
              variant={viewMode === 'list' ? 'solid' : 'flat'}
              color={viewMode === 'list' ? 'primary' : 'default'}
              onPress={() => setViewMode('list')}
            >
              <List size={20} />
            </Button>
          </div>
        </div>

        {/* Bulk Actions Bar */}
        {isSelectMode && (
          <div className="flex items-center gap-4 p-4 bg-default-100 rounded-lg">
            <Checkbox
              isSelected={selectedWorkflows.size === filteredWorkflows.length}
              isIndeterminate={
                selectedWorkflows.size > 0 && selectedWorkflows.size < filteredWorkflows.length
              }
              onValueChange={handleSelectAll}
            >
              Select All ({selectedWorkflows.size} selected)
            </Checkbox>
            <div className="flex gap-2 ml-auto">
              <Button
                color="danger"
                variant="flat"
                size="sm"
                startContent={<Trash2 size={16} />}
                onPress={handleBulkDelete}
                isDisabled={selectedWorkflows.size === 0}
              >
                Delete
              </Button>
              <Button
                color="default"
                variant="flat"
                size="sm"
                startContent={<Archive size={16} />}
                isDisabled={selectedWorkflows.size === 0}
              >
                Archive
              </Button>
              <Button
                color="default"
                variant="flat"
                size="sm"
                startContent={<Download size={16} />}
                isDisabled={selectedWorkflows.size === 0}
              >
                Export
              </Button>
              <Button
                variant="flat"
                size="sm"
                onPress={() => {
                  setIsSelectMode(false);
                  setSelectedWorkflows(new Set());
                }}
              >
                Cancel
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Action Buttons */}
      {!isSelectMode && filteredWorkflows.length > 0 && (
        <div className="mb-4">
          <Button variant="flat" size="sm" onPress={() => setIsSelectMode(true)}>
            Select Multiple
          </Button>
        </div>
      )}

      {/* Content */}
      {filteredWorkflows.length === 0 ? (
        <Card>
          <CardBody className="text-center py-16">
            <div className="mb-6">
              <div className="w-24 h-24 mx-auto mb-4 rounded-full bg-primary-50 flex items-center justify-center">
                <Layers size={48} className="text-primary-400" />
              </div>
              <h2 className="text-xl font-semibold mb-2">
                {searchQuery ? '検索結果が見つかりません' : 'ワークフローがまだありません'}
              </h2>
              <p className="text-default-500 max-w-md mx-auto">
                {searchQuery
                  ? `「${searchQuery}」に一致するワークフローはありません。別のキーワードで検索してください。`
                  : '画像処理を自動化するワークフローを作成しましょう。テンプレートから始めることも、ゼロから作成することもできます。'}
              </p>
            </div>
            <Button
              color="primary"
              size="lg"
              startContent={<Plus size={20} />}
              onPress={handleCreateNew}
              isLoading={isCreating}
            >
              {isCreating ? '作成中...' : '最初のワークフローを作成'}
            </Button>
          </CardBody>
        </Card>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredWorkflows.map((workflow) => (
            <Card
              key={workflow.id}
              className="hover:shadow-lg transition-all duration-200 relative"
              isPressable={!isSelectMode}
              onPress={() => !isSelectMode && navigate(`/workflows/${workflow.id}`)}
            >
              {isSelectMode && (
                <div className="absolute top-3 left-3 z-10">
                  <Checkbox
                    isSelected={selectedWorkflows.has(workflow.id)}
                    onValueChange={() => handleSelectWorkflow(workflow.id)}
                  />
                </div>
              )}
              <CardHeader className="flex justify-between items-start pb-2">
                <div className="flex-1">
                  <h3 className="text-lg font-semibold line-clamp-1">{workflow.name}</h3>
                  <div className="flex items-center gap-2 mt-1">
                    <Chip size="sm" color={getStatusColor(workflow.status)} variant="flat">
                      {getStatusLabel(workflow.status)}
                    </Chip>
                    {workflow.tags?.map((tag) => (
                      <Chip key={tag} size="sm" variant="flat">
                        {tag}
                      </Chip>
                    ))}
                  </div>
                </div>
                {!isSelectMode && (
                  <Dropdown>
                    <DropdownTrigger>
                      <Button isIconOnly variant="light" size="sm">
                        <MoreVertical size={16} />
                      </Button>
                    </DropdownTrigger>
                    <DropdownMenu aria-label="Workflow actions">
                      <DropdownItem
                        key="edit"
                        startContent={<Edit size={16} />}
                        onPress={() => navigate(`/workflows/${workflow.id}`)}
                      >
                        Edit
                      </DropdownItem>
                      <DropdownItem key="test" startContent={<Play size={16} />}>
                        Test Run
                      </DropdownItem>
                      <DropdownItem key="duplicate" startContent={<Plus size={16} />}>
                        Duplicate
                      </DropdownItem>
                      <DropdownItem key="export" startContent={<Download size={16} />}>
                        Export
                      </DropdownItem>
                      <DropdownItem
                        key="delete"
                        className="text-danger"
                        color="danger"
                        startContent={<Trash2 size={16} />}
                        onPress={() => handleDelete(workflow.id)}
                      >
                        Delete
                      </DropdownItem>
                    </DropdownMenu>
                  </Dropdown>
                )}
              </CardHeader>
              <CardBody className="pt-0">
                <p className="text-sm text-default-600 mb-4 line-clamp-2">
                  {workflow.description || 'No description'}
                </p>

                {/* Stats */}
                <div className="grid grid-cols-2 gap-3 mb-4">
                  <div className="flex items-center gap-2">
                    <Play size={14} className="text-default-400" />
                    <span className="text-sm text-default-600">
                      {workflow.executionCount || 0} runs
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle size={14} className="text-success" />
                    <span className="text-sm text-default-600">
                      {workflow.successRate || 0}% success
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock size={14} className="text-default-400" />
                    <span className="text-sm text-default-600">
                      {formatDate(workflow.lastExecutedAt)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Calendar size={14} className="text-default-400" />
                    <span className="text-sm text-default-600">
                      {formatDate(workflow.updatedAt)}
                    </span>
                  </div>
                </div>

                {/* Quick Actions */}
                {!isSelectMode && (
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      color="primary"
                      variant="flat"
                      className="flex-1"
                      startContent={<Edit size={14} />}
                      onPress={() => navigate(`/workflows/${workflow.id}`)}
                    >
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      color="success"
                      variant="flat"
                      className="flex-1"
                      startContent={<Play size={14} />}
                    >
                      Test
                    </Button>
                  </div>
                )}
              </CardBody>
            </Card>
          ))}
        </div>
      ) : (
        // List View
        <div className="space-y-2">
          {filteredWorkflows.map((workflow) => (
            <Card key={workflow.id} className="p-4">
              <div className="flex items-center gap-4">
                {isSelectMode && (
                  <Checkbox
                    isSelected={selectedWorkflows.has(workflow.id)}
                    onValueChange={() => handleSelectWorkflow(workflow.id)}
                  />
                )}
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-1">
                    <h3 className="text-lg font-semibold">{workflow.name}</h3>
                    <Chip size="sm" color={getStatusColor(workflow.status)} variant="flat">
                      {getStatusLabel(workflow.status)}
                    </Chip>
                  </div>
                  <p className="text-sm text-default-600">
                    {workflow.description || 'No description'}
                  </p>
                </div>
                <div className="flex items-center gap-6 text-sm text-default-500">
                  <div className="flex items-center gap-1">
                    <Play size={14} />
                    <span>{workflow.executionCount || 0}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <CheckCircle size={14} className="text-success" />
                    <span>{workflow.successRate || 0}%</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Clock size={14} />
                    <span>{formatDate(workflow.lastExecutedAt)}</span>
                  </div>
                </div>
                {!isSelectMode && (
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      color="primary"
                      variant="flat"
                      startContent={<Edit size={14} />}
                      onPress={() => navigate(`/workflows/${workflow.id}`)}
                    >
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      color="success"
                      variant="flat"
                      startContent={<Play size={14} />}
                    >
                      Test
                    </Button>
                    <Button
                      size="sm"
                      color="danger"
                      variant="flat"
                      isIconOnly
                      onPress={() => handleDelete(workflow.id)}
                    >
                      <Trash2 size={14} />
                    </Button>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalItems > itemsPerPage && (
        <div className="flex justify-center mt-8">
          <Pagination
            total={Math.ceil(totalItems / itemsPerPage)}
            page={currentPage}
            onChange={setCurrentPage}
            showControls
            boundaries={1}
            siblings={1}
          />
        </div>
      )}
    </div>
  );
}
