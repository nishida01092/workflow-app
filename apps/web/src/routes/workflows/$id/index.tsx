import { useParams, Link, useSearchParams, useNavigate } from 'react-router';
import { useState, useEffect } from 'react';
import {
  Button,
  Tabs,
  Tab,
  Card,
  CardBody,
  Input,
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  useDisclosure,
  Dropdown,
  DropdownTrigger,
  DropdownMenu,
  DropdownItem,
} from '@heroui/react';
import {
  Save,
  Play,
  AlertCircle,
  ArrowLeft,
  Undo2,
  Redo2,
  Settings,
  Terminal,
  Bug,
  History,
  Download,
  Upload,
  CloudUpload,
  Share2,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Plus,
  Layers,
  Command,
  X,
  Key,
} from 'lucide-react';
import WorkflowEditor from './components/WorkflowEditor';
import { NodePalette } from '../../../components/workflow-editor/NodePalette';
import { useWorkflowStore } from '../../../stores/workflowStore';
import { validateWorkflow } from '../../../lib/workflow-validation';

export default function WorkflowDetailPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const isNewMode = searchParams.get('mode') === 'new';

  const [showBottomPanel, setShowBottomPanel] = useState(false);
  const [bottomTab, setBottomTab] = useState('console');
  const [workflowName, setWorkflowName] = useState('');
  const [isEditingName, setIsEditingName] = useState(isNewMode);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [, setSaveStatus] = useState<'idle' | 'saving' | 'success' | 'error'>('idle');
  const [, setSaveMessage] = useState<string>('');
  const [executionLogs] = useState<string[]>([]);
  const [isExecutionModalOpen, setIsExecutionModalOpen] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState<any[]>([]);
  const [isExecuting, setIsExecuting] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const { isDirty, saveWorkflow, nodes, edges, name, status, loadWorkflow, setStatus, isLoading } = useWorkflowStore();

  // Quick Start Modal for new workflows
  const {
    isOpen: isQuickStartOpen,
    onOpen: onQuickStartOpen,
    onOpenChange: onQuickStartChange,
  } = useDisclosure();
  const [showQuickStart, setShowQuickStart] = useState(isNewMode);

  // Load workflow when component mounts
  useEffect(() => {
    if (id) {
      loadWorkflow(id);
    }
  }, [id, loadWorkflow]);

  // Update workflow name from store
  useEffect(() => {
    if (name && !isEditingName) {
      setWorkflowName(name);
    }
  }, [name, isEditingName]);

  useEffect(() => {
    const validation = validateWorkflow(nodes, edges);
    setValidationErrors(validation.errors);
  }, [nodes, edges]);


  // Show quick start panel on first load for new workflows
  useEffect(() => {
    if (isNewMode && showQuickStart) {
      onQuickStartOpen();
      setShowQuickStart(false); // Only show once
    }
  }, [isNewMode, showQuickStart, onQuickStartOpen]);

  // Add keyboard shortcut for save (Cmd+S or Ctrl+S)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 's') {
        e.preventDefault();
        if (isDirty && validationErrors.length === 0) {
          handleSave();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isDirty, validationErrors]);

  // Prevent default drag and drop behavior when modal is open
  useEffect(() => {
    if (isExecutionModalOpen) {
      const preventDragDefault = (e: DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
      };

      // Prevent the browser from navigating when dropping files
      document.addEventListener('dragover', preventDragDefault);
      document.addEventListener('drop', preventDragDefault);
      
      return () => {
        document.removeEventListener('dragover', preventDragDefault);
        document.removeEventListener('drop', preventDragDefault);
      };
    }
  }, [isExecutionModalOpen]);

  if (!id) {
    return <div>Invalid workflow ID</div>;
  }

  const handleSave = async () => {
    const validation = validateWorkflow(nodes, edges);
    if (!validation.isValid) {
      setSaveStatus('error');
      setSaveMessage('Please fix validation errors before saving');
      setTimeout(() => setSaveStatus('idle'), 3000);
      return;
    }

    setSaveStatus('saving');
    setSaveMessage('Saving workflow...');

    try {
      await saveWorkflow();
      setSaveStatus('success');
      setSaveMessage('Workflow saved successfully!');
      setTimeout(() => setSaveStatus('idle'), 3000);
    } catch (error) {
      setSaveStatus('error');
      setSaveMessage(error instanceof Error ? error.message : 'Failed to save workflow');
      setTimeout(() => setSaveStatus('idle'), 5000);
    }
  };

  const handleExecute = () => {
    const validation = validateWorkflow(nodes, edges);
    if (!validation.isValid) {
      setSaveStatus('error');
      setSaveMessage('Please fix validation errors before executing');
      setTimeout(() => setSaveStatus('idle'), 3000);
      return;
    }

    // Check if workflow has User Files node
    const hasUserFilesNode = nodes.some(node => node.type === 'user-files');
    if (hasUserFilesNode) {
      setIsExecutionModalOpen(true);
    } else {
      // For workflows without User Files node, execute directly
      executeWorkflow([]);
    }
  };

  const executeWorkflow = async (formData: FormData) => {
    setIsExecuting(true);
    try {
      // Use the new direct upload endpoint
      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3100';
      const userId = localStorage.getItem('userId') || 'default-user';
      const response = await fetch(`${apiUrl}/api/v1/workflow-execution/${id}/execute`, {
        method: 'POST',
        headers: {
          'x-user-id': userId,
        },
        body: formData,
      });

      if (!response.ok) {
        throw new Error('Workflow execution failed');
      }

      const result = await response.json();
      console.log('Workflow execution result:', result);
      
      setSaveStatus('success');
      setSaveMessage('ファイルをGoogle Driveにアップロードしました');
      setTimeout(() => setSaveStatus('idle'), 3000);
      
      // Close the modal
      setIsExecutionModalOpen(false);
    } catch (error) {
      console.error('Execution error:', error);
      setSaveStatus('error');
      setSaveMessage(error instanceof Error ? error.message : 'Failed to execute workflow');
      setTimeout(() => setSaveStatus('idle'), 5000);
    } finally {
      setIsExecuting(false);
    }
  };

  const handleUploadComplete = (files: any[]) => {
    setUploadedFiles(files);
    // Don't execute here, wait for actual form submission
  };


  return (
    <div className="h-screen bg-gray-50 flex flex-col">
      {/* Top Toolbar */}
      <header className="bg-white border-b border-gray-200 shadow-sm">
        <div className="px-4 py-2 border-b border-gray-100">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button
                as={Link}
                to="/workflows"
                variant="light"
                size="sm"
                startContent={<ArrowLeft size={16} />}
              >
                一覧に戻る
              </Button>
              <div className="flex items-center gap-2">
                {isEditingName ? (
                  <Input
                    value={workflowName}
                    onChange={(e) => setWorkflowName(e.target.value)}
                    onBlur={() => setIsEditingName(false)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') setIsEditingName(false);
                    }}
                    size="sm"
                    className="w-48"
                    autoFocus
                  />
                ) : (
                  <h1
                    className="text-lg font-semibold cursor-pointer hover:text-primary"
                    onClick={() => setIsEditingName(true)}
                  >
                    {workflowName || name || '新しいワークフロー'}
                  </h1>
                )}
                <Dropdown>
                  <DropdownTrigger>
                    <Button
                      size="sm"
                      variant="flat"
                      color={status === 'draft' ? 'warning' : status === 'active' ? 'success' : 'default'}
                      className="min-w-[100px]"
                    >
                      {status === 'draft' && '下書き'}
                      {status === 'active' && '公開中'}
                      {status === 'inactive' && '非公開'}
                    </Button>
                  </DropdownTrigger>
                  <DropdownMenu
                    aria-label="ステータス変更"
                    selectedKeys={[status]}
                    selectionMode="single"
                    onSelectionChange={(keys) => {
                      const newStatus = Array.from(keys)[0] as 'draft' | 'active' | 'inactive';
                      if (newStatus) {
                        setStatus(newStatus);
                      }
                    }}
                  >
                    <DropdownItem key="draft" color="warning">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 bg-warning-500 rounded-full"></div>
                        下書き
                      </div>
                    </DropdownItem>
                    <DropdownItem key="active" color="success">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 bg-success-500 rounded-full"></div>
                        公開中
                      </div>
                    </DropdownItem>
                    <DropdownItem key="inactive" color="default">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 bg-default-500 rounded-full"></div>
                        非公開
                      </div>
                    </DropdownItem>
                  </DropdownMenu>
                </Dropdown>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                color="primary"
                variant="flat"
                size="sm"
                startContent={<Plus size={16} />}
                onPress={() => {
                  // Trigger command palette
                  const event = new KeyboardEvent('keydown', {
                    key: 'k',
                    metaKey: true,
                    ctrlKey: true,
                  });
                  window.dispatchEvent(event);
                }}
                title="ノードを追加 (⌘K)"
              >
                ノード追加
              </Button>
              <Button
                isIconOnly
                variant="light"
                size="sm"
                onPress={() => {
                  const event = new KeyboardEvent('keydown', {
                    key: 'k',
                    metaKey: true,
                    ctrlKey: true,
                  });
                  window.dispatchEvent(event);
                }}
                title="コマンドパレット (⌘K)"
              >
                <Command size={18} />
              </Button>
              <div className="w-px h-6 bg-gray-200 mx-1" />
              <Button
                isIconOnly
                variant="light"
                size="sm"
                onPress={() => {}}
                title="元に戻す (Ctrl+Z)"
              >
                <Undo2 size={18} />
              </Button>
              <Button
                isIconOnly
                variant="light"
                size="sm"
                onPress={() => {}}
                title="やり直す (Ctrl+Y)"
              >
                <Redo2 size={18} />
              </Button>
              <div className="w-px h-6 bg-gray-200 mx-1" />
              <Button
                color="success"
                variant="flat"
                size="sm"
                startContent={<Play size={16} />}
                onPress={handleExecute}
                isDisabled={validationErrors.length > 0}
                isLoading={isExecuting}
              >
                実行
              </Button>
              <Button
                color="primary"
                variant="flat"
                size="sm"
                startContent={<Save size={16} />}
                onPress={handleSave}
                isDisabled={!isDirty || validationErrors.length > 0}
                isLoading={isLoading}
              >
                保存
              </Button>
              <Button isIconOnly variant="light" size="sm" onPress={() => {}}>
                <Download size={18} />
              </Button>
              <Button isIconOnly variant="light" size="sm" onPress={() => {}}>
                <Upload size={18} />
              </Button>
              <Button isIconOnly variant="light" size="sm" onPress={() => {}}>
                <Share2 size={18} />
              </Button>
              <Dropdown>
                <DropdownTrigger>
                  <Button isIconOnly variant="light" size="sm">
                    <Settings size={18} />
                  </Button>
                </DropdownTrigger>
                <DropdownMenu 
                  aria-label="Settings"
                  onAction={(key) => {
                    if (key === 'credentials') {
                      navigate('/settings/credentials');
                    }
                  }}
                >
                  <DropdownItem 
                    key="credentials" 
                    startContent={<Key size={16} />}
                    description="Google Drive、Dropboxなどの認証情報を管理"
                  >
                    認証情報管理
                  </DropdownItem>
                  <DropdownItem 
                    key="preferences" 
                    isDisabled
                    description="ワークフローの設定"
                  >
                    環境設定
                  </DropdownItem>
                </DropdownMenu>
              </Dropdown>
            </div>
          </div>
        </div>
        {validationErrors.length > 0 && (
          <div className="px-4 py-2 bg-danger-50 border-b border-danger-100">
            <div className="flex items-center gap-2">
              <AlertCircle size={16} className="text-danger" />
              <span className="text-sm text-danger-700">
                {validationErrors.length}件のエラーがあります: {validationErrors[0]}
              </span>
            </div>
          </div>
        )}
      </header>

      {/* Main Content Area */}
      <main className="flex-1 flex overflow-hidden">
        {/* Node Palette Sidebar */}
        <NodePalette
          onDragStart={(event, nodeType) => {
            event.dataTransfer.setData('application/reactflow', nodeType);
            event.dataTransfer.effectAllowed = 'move';
          }}
        />
        
        {/* Full-screen Canvas */}
        <div className="flex-1 flex flex-col relative">
          <div className="flex-1 relative">
            <WorkflowEditor workflowId={id} />

            {/* Canvas Controls */}
            <div className="absolute bottom-4 right-4 flex flex-col gap-2">
              <Button
                isIconOnly
                size="sm"
                variant="solid"
                color="default"
                className="bg-white shadow-md"
                onPress={() => {}}
              >
                <ZoomIn size={16} />
              </Button>
              <Button
                isIconOnly
                size="sm"
                variant="solid"
                color="default"
                className="bg-white shadow-md"
                onPress={() => {}}
              >
                <ZoomOut size={16} />
              </Button>
              <Button
                isIconOnly
                size="sm"
                variant="solid"
                color="default"
                className="bg-white shadow-md"
                onPress={() => {}}
              >
                <Maximize2 size={16} />
              </Button>
            </div>
          </div>

          {/* Bottom Panel */}
          {showBottomPanel && (
            <div className="h-64 bg-white border-t border-gray-200">
              <Tabs
                selectedKey={bottomTab}
                onSelectionChange={(key) => setBottomTab(key as string)}
                size="sm"
                className="px-2"
              >
                <Tab
                  key="console"
                  title={
                    <div className="flex items-center gap-2">
                      <Terminal size={14} />
                      コンソール
                    </div>
                  }
                >
                  <Card className="h-48 overflow-auto">
                    <CardBody className="font-mono text-xs">
                      {executionLogs.length === 0 ? (
                        <p className="text-default-400">実行ログがここに表示されます</p>
                      ) : (
                        executionLogs.map((log, index) => (
                          <div key={index} className="py-1">
                            {log}
                          </div>
                        ))
                      )}
                    </CardBody>
                  </Card>
                </Tab>
                <Tab
                  key="debug"
                  title={
                    <div className="flex items-center gap-2">
                      <Bug size={14} />
                      デバッグ
                    </div>
                  }
                >
                  <Card className="h-48">
                    <CardBody>
                      <p className="text-default-400">デバッグ情報がここに表示されます</p>
                    </CardBody>
                  </Card>
                </Tab>
                <Tab
                  key="history"
                  title={
                    <div className="flex items-center gap-2">
                      <History size={14} />
                      履歴
                    </div>
                  }
                >
                  <Card className="h-48">
                    <CardBody>
                      <p className="text-default-400">変更履歴がここに表示されます</p>
                    </CardBody>
                  </Card>
                </Tab>
              </Tabs>
            </div>
          )}
        </div>
      </main>

      {/* Bottom Toggle Button */}
      {!showBottomPanel && (
        <button
          className="fixed bottom-4 left-1/2 transform -translate-x-1/2 bg-white shadow-lg rounded-full px-4 py-2 text-sm hover:shadow-xl transition-shadow"
          onClick={() => setShowBottomPanel(true)}
        >
          <div className="flex items-center gap-2">
            <Terminal size={14} />
            コンソールを開く
          </div>
        </button>
      )}

      {/* Quick Start Modal for New Workflows */}
      <Modal isOpen={isQuickStartOpen} onOpenChange={onQuickStartChange} size="2xl">
        <ModalContent>
          {(onClose) => (
            <>
              <ModalHeader className="flex flex-col gap-1">
                ワークフローを開始する
                <p className="text-sm font-normal text-default-500">
                  テンプレートから始めるか、ゼロから構築するか選択してください
                </p>
              </ModalHeader>
              <ModalBody className="gap-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Template Option */}
                  <Card
                    isPressable
                    onPress={() => {
                      // TODO: Show template gallery
                      onClose();
                      alert('テンプレートギャラリーは準備中です');
                    }}
                    className="p-4 hover:scale-105 transition-transform"
                  >
                    <CardBody className="text-center space-y-2">
                      <div className="w-16 h-16 mx-auto bg-primary-100 rounded-full flex items-center justify-center">
                        <Layers size={32} className="text-primary" />
                      </div>
                      <h3 className="font-semibold">テンプレートから始める</h3>
                      <p className="text-sm text-default-500">
                        事前に構築されたワークフローをカスタマイズ
                      </p>
                    </CardBody>
                  </Card>

                  {/* Blank Option */}
                  <Card
                    isPressable
                    onPress={() => {
                      onClose();
                      // Canvas is already empty for new workflows
                    }}
                    className="p-4 hover:scale-105 transition-transform"
                  >
                    <CardBody className="text-center space-y-2">
                      <div className="w-16 h-16 mx-auto bg-success-100 rounded-full flex items-center justify-center">
                        <Plus size={32} className="text-success" />
                      </div>
                      <h3 className="font-semibold">ゼロから作成</h3>
                      <p className="text-sm text-default-500">空のキャンバスから自由に構築</p>
                    </CardBody>
                  </Card>
                </div>

                {/* Tips Section */}
                <div className="p-4 bg-default-100 rounded-lg">
                  <h4 className="font-medium mb-2">💡 クイックヒント</h4>
                  <ul className="text-sm text-default-600 space-y-1">
                    <li>• 左側のパレットからノードをドラッグ＆ドロップ</li>
                    <li>• ノードを接続して処理フローを作成</li>
                    <li>• 右側のパネルでノードを設定</li>
                    <li>• Ctrl+S（またはCmd+S）で保存</li>
                  </ul>
                </div>
              </ModalBody>
              <ModalFooter>
                <Button variant="flat" onPress={onClose}>
                  後で選択
                </Button>
              </ModalFooter>
            </>
          )}
        </ModalContent>
      </Modal>

      {/* File Upload Modal for Execution */}
      <Modal 
        isOpen={isExecutionModalOpen} 
        onOpenChange={(open) => setIsExecutionModalOpen(open)}
        size="2xl"
        isDismissable={!isExecuting}
        backdrop="blur"
        aria-labelledby="workflow-execution-modal"
        classNames={{
          backdrop: "bg-black/80 backdrop-blur-sm"
        }}
      >
        <ModalContent 
          className="bg-background"
          onDragEnter={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragging(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            e.stopPropagation();
            // Only set isDragging to false if leaving the modal entirely
            if (!e.currentTarget.contains(e.relatedTarget as Node)) {
              setIsDragging(false);
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          onDrop={async (e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsDragging(false);
            
            const droppedFiles = e.dataTransfer.files;
            if (droppedFiles && droppedFiles.length > 0) {
              const formData = new FormData();
              const fileList = Array.from(droppedFiles);
              fileList.forEach(file => {
                formData.append('files', file);
              });
              
              // Store uploaded files info
              setUploadedFiles(fileList.map(f => ({
                name: f.name,
                size: f.size,
                type: f.type
              })));
              
              // Execute workflow with files
              await executeWorkflow(formData);
            }
          }}>
          {(onClose) => (
            <>
              <ModalHeader className="flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 id="workflow-execution-modal">ワークフローを実行</h2>
                    <p className="text-sm font-normal text-default-500">
                      ファイルをアップロードしてワークフローを開始します
                    </p>
                  </div>
                  {!isExecuting && (
                    <Button
                      isIconOnly
                      variant="light"
                      size="sm"
                      onPress={onClose}
                    >
                      <X size={20} />
                    </Button>
                  )}
                </div>
              </ModalHeader>
              <ModalBody className="gap-4">
                <Card
                  className={`border-2 border-dashed transition-all cursor-pointer ${
                    isDragging 
                      ? 'border-primary bg-primary/10 scale-[1.02]' 
                      : 'border-default-300 hover:border-default-400 bg-default-50'
                  }`}
                  onClick={() => document.getElementById('workflow-file-input')?.click()}
                  role="button"
                  tabIndex={0}
                  aria-label="ファイルアップロードエリア"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      document.getElementById('workflow-file-input')?.click();
                    }
                  }}
                >
                  <CardBody className="p-12 text-center">
                    <CloudUpload className="w-16 h-16 mx-auto mb-4 text-default-600" aria-hidden="true" />
                    <p className="text-lg font-semibold mb-2 text-foreground">
                      {isDragging ? 'ファイルをドロップ' : 'クリックまたはドラッグ＆ドロップ'}
                    </p>
                    <p className="text-sm text-default-600">
                      対応形式: すべてのファイル
                    </p>
                    <p className="text-sm text-default-600">
                      最大サイズ: 50MB / 最大10ファイル
                    </p>
                  </CardBody>
                </Card>
                
                <input
                  id="workflow-file-input"
                  type="file"
                  multiple
                  className="hidden"
                  aria-label="ファイル選択"
                  accept="*"
                  onChange={async (e) => {
                    const files = e.target.files;
                    if (files && files.length > 0) {
                      const formData = new FormData();
                      const fileList = Array.from(files);
                      fileList.forEach(file => {
                        formData.append('files', file);
                      });
                      
                      // Store uploaded files info
                      setUploadedFiles(fileList.map(f => ({
                        name: f.name,
                        size: f.size,
                        type: f.type
                      })));
                      
                      // Execute workflow with files
                      await executeWorkflow(formData);
                    }
                  }}
                />
                
                {isExecuting && (
                  <div className="p-4 bg-primary-50 rounded-lg">
                    <p className="text-sm text-primary-700">
                      ファイルをGoogle Driveにアップロード中...
                    </p>
                  </div>
                )}
              </ModalBody>
              <ModalFooter>
                {!isExecuting && (
                  <Button variant="flat" onPress={onClose}>
                    キャンセル
                  </Button>
                )}
              </ModalFooter>
            </>
          )}
        </ModalContent>
      </Modal>
    </div>
  );
}
