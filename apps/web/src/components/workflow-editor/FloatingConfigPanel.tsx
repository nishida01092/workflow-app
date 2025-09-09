import { useState, useEffect, useMemo } from 'react';
import { Card, CardBody, Input, Select, SelectItem, SelectSection, Button, Switch, Divider, Chip } from '@heroui/react';
import { X, Pin, PinOff, Trash2, HelpCircle } from 'lucide-react';
import { useWorkflowStore } from '../../stores/workflowStore';
import { motion, AnimatePresence } from 'framer-motion';
import { DataSelector } from './DataSelector';
import type { NodeAction, DynamicNodeMetadata } from '@workflow-app/node-core';

interface FloatingConfigPanelProps {
  isOpen: boolean;
  isPinned: boolean;
  onTogglePin: () => void;
  onClose: () => void;
}

interface FieldConfig {
  name: string;
  label: string;
  type: 'text' | 'number' | 'select' | 'switch' | 'slider' | 'textarea';
  placeholder?: string;
  options?: string[];
  min?: number;
  max?: number;
}

interface NodeConfig {
  title: string;
  fields: FieldConfig[];
}

const nodeConfigSchema: Record<string, NodeConfig> = {
  // Webhook Node
  'webhook': {
    title: 'Webhook',
    fields: [
      { name: 'url', label: 'Webhook URL', type: 'text', placeholder: 'https://api.example.com/webhook' },
      { name: 'method', label: 'HTTP Method', type: 'select', options: ['GET', 'POST', 'PUT', 'DELETE'] },
      { name: 'headers', label: 'Headers (JSON)', type: 'textarea', placeholder: '{"Content-Type": "application/json"}' },
      { name: 'timeout', label: 'Timeout (ms)', type: 'number', placeholder: '30000' },
    ],
  },
  // Slack Node - Now using action-based configuration
  // 'slack': {
  //   title: 'Slack Integration',
  //   fields: [
  //     { name: 'webhookUrl', label: 'Webhook URL', type: 'text', placeholder: 'https://hooks.slack.com/services/...' },
  //     { name: 'channel', label: 'Channel', type: 'text', placeholder: '#general' },
  //     { name: 'username', label: 'Bot Username', type: 'text', placeholder: 'workflow-app Bot' },
  //     { name: 'iconEmoji', label: 'Icon Emoji', type: 'text', placeholder: ':robot_face:' },
  //   ],
  // },
  // Cloudinary Node - Now using action-based configuration
  // 'cloudinary': {
  //   title: 'Cloudinary',
  //   fields: [
  //     { name: 'cloudName', label: 'Cloud Name', type: 'text', placeholder: 'your-cloud-name' },
  //     { name: 'apiKey', label: 'API Key', type: 'text', placeholder: 'your-api-key' },
  //     { name: 'apiSecret', label: 'API Secret', type: 'text', placeholder: 'your-api-secret' },
  //     { name: 'transformation', label: 'Transformation', type: 'select', options: ['resize', 'crop', 'effects', 'optimize', 'ai_background'] },
  //     { name: 'width', label: 'Width', type: 'number', placeholder: '800' },
  //     { name: 'height', label: 'Height', type: 'number', placeholder: '600' },
  //     { name: 'quality', label: 'Quality (%)', type: 'slider', min: 1, max: 100 },
  //     { name: 'format', label: 'Output Format', type: 'select', options: ['auto', 'jpg', 'png', 'webp', 'avif'] },
  //   ],
  // },
  // OpenAI Node - Now using action-based configuration
  // 'openai': {
  //   title: 'OpenAI',
  //   fields: [
  //     { name: 'apiKey', label: 'API Key', type: 'text', placeholder: 'sk-...' },
  //     { name: 'model', label: 'Model', type: 'select', options: ['gpt-4-vision-preview', 'dall-e-3', 'dall-e-2'] },
  //     { name: 'prompt', label: 'Prompt', type: 'textarea', placeholder: 'Describe what you want...' },
  //     { name: 'maxTokens', label: 'Max Tokens', type: 'number', placeholder: '500' },
  //     { name: 'size', label: 'Image Size', type: 'select', options: ['1024x1024', '1792x1024', '1024x1792'] },
  //     { name: 'quality', label: 'Quality', type: 'select', options: ['standard', 'hd'] },
  //   ],
  // },
  // Google Drive Node
  'google-drive': {
    title: 'Google Drive',
    fields: [
      { name: 'credentials', label: 'Service Account JSON', type: 'textarea', placeholder: 'Paste your service account JSON here' },
      { name: 'folderId', label: 'Folder ID', type: 'text', placeholder: 'folder-id' },
      { name: 'fileId', label: 'File ID', type: 'text', placeholder: 'file-id' },
      { name: 'fileSource', label: 'File Source', type: 'select', options: ['id', 'path', 'search'] },
      { name: 'destination', label: 'Destination', type: 'select', options: ['root', 'folder'] },
      { name: 'overwrite', label: 'Overwrite Existing', type: 'switch' },
    ],
  },
};

export default function FloatingConfigPanel({
  isOpen,
  isPinned,
  onTogglePin,
  onClose,
}: FloatingConfigPanelProps) {
  const { selectedNodeId, nodes, edges, updateNode, deleteNode } = useWorkflowStore();
  const [nodeConfig, setNodeConfig] = useState<any>({});
  const [selectedActionId, setSelectedActionId] = useState<string>('');
  
  const selectedNode = nodes.find(n => n.id === selectedNodeId);
  const nodeType = selectedNode?.type || '';
  const metadata = selectedNode?.data?.metadata as DynamicNodeMetadata | undefined;
  const schema = nodeConfigSchema[nodeType as keyof typeof nodeConfigSchema];
  
  console.log('FloatingConfigPanel render:', {
    isOpen,
    selectedNodeId,
    selectedNode,
    metadata,
    schema,
    hasActions: !!metadata?.actions,
    hasSchema: !!schema
  });
  
  // Get connected nodes (nodes that have edges pointing to the selected node)
  const connectedNodes = useMemo(() => {
    if (!selectedNode) return [];
    
    // Find edges where target is the selected node
    const incomingEdges = edges.filter(edge => edge.target === selectedNode.id);
    
    // Get the source nodes for these edges
    return incomingEdges.map(edge => {
      const sourceNode = nodes.find(n => n.id === edge.source);
      if (sourceNode) {
        // Get metadata from the source node
        const sourceMetadata = sourceNode.data?.metadata as DynamicNodeMetadata | undefined;
        let sampleData = sourceNode.data?.sampleOutput;
        
        // If we have metadata with current action and its output definition
        if (sourceMetadata && sourceNode.data?.selectedAction) {
          const currentAction = sourceMetadata.actions?.find(
            (a: NodeAction) => a.id === sourceNode.data?.selectedAction
          );
          
          if (currentAction?.output) {
            // Generate sample data from output definition
            sampleData = generateSampleFromOutput(currentAction.output);
          }
        }
        
        // Fallback to basic sample data if no metadata output
        if (!sampleData) {
          sampleData = {
            data: 'Sample output data',
            status: 'success',
            timestamp: Date.now()
          };
        }
        
        return {
          nodeId: sourceNode.id,
          nodeType: sourceNode.type || 'unknown',
          nodeName: sourceNode.data?.label || sourceNode.type || sourceNode.id,
          outputFields: sourceNode.data?.outputs || {},
          sampleData,
        };
      }
      return null;
    }).filter(Boolean) as any[];
  }, [selectedNode, nodes, edges]);
  
  // Generate sample data from output definition
  const generateSampleFromOutput = (output: any): any => {
    const sample: any = {};
    
    for (const [key, value] of Object.entries(output)) {
      if (typeof value === 'string') {
        // Handle type definitions
        if (value === 'string') sample[key] = 'sample_' + key;
        else if (value === 'number') sample[key] = 123;
        else if (value === 'boolean') sample[key] = true;
        else if (value === 'Date') sample[key] = new Date().toISOString();
        else if (value === 'Buffer') sample[key] = '[Binary Data]';
        else if (value.startsWith('Array')) sample[key] = [];
        else if (value.includes('string[]')) sample[key] = ['item1', 'item2'];
        else sample[key] = value;
      } else if (typeof value === 'object') {
        // Recursively generate for nested objects
        sample[key] = generateSampleFromOutput(value);
      } else {
        sample[key] = value;
      }
    }
    
    return sample;
  };
  
  // Get available actions based on node position in workflow
  const availableActions = useMemo(() => {
    if (!metadata?.actions) return [];
    
    const hasIncomingEdges = edges.some(e => e.target === selectedNodeId);
    const isFirstNode = !hasIncomingEdges;
    
    return metadata.actions.filter(action => {
      // First node can only be trigger or query
      if (isFirstNode) {
        return action.availability.canBeFirst;
      }
      
      // Non-first nodes can't be triggers
      if (action.category === 'trigger') {
        return false;
      }
      
      // Actions that require input must have incoming edges
      if (action.availability.requiresInput && !hasIncomingEdges) {
        return false;
      }
      
      return true;
    });
  }, [metadata, edges, selectedNodeId]);
  
  // Group actions by category
  const groupedActions = useMemo(() => {
    const groups: Record<string, NodeAction[]> = {
      trigger: [],
      query: [],
      action: [],
      monitor: [],
    };
    
    availableActions.forEach(action => {
      groups[action.category].push(action);
    });
    
    return groups;
  }, [availableActions]);

  useEffect(() => {
    if (selectedNode) {
      setNodeConfig(selectedNode.data?.config || {});
      // Set selected action from node data or default to first available
      const currentActionId = selectedNode.data?.selectedAction;
      if (currentActionId && typeof currentActionId === 'string') {
        setSelectedActionId(currentActionId);
      } else if (availableActions.length > 0) {
        setSelectedActionId(availableActions[0].id);
      }
    }
  }, [selectedNode, availableActions]);
  
  const handleActionChange = (actionId: string) => {
    setSelectedActionId(actionId);
    const action = metadata?.actions?.find(a => a.id === actionId);
    
    if (selectedNodeId && action) {
      updateNode(selectedNodeId, {
        ...selectedNode?.data,
        selectedAction: actionId,
        mode: action.mode, // Set internal mode based on action
      });
    }
  };
  
  // Get current action parameters
  const currentAction = metadata?.actions?.find(a => a.id === selectedActionId);
  const actionParameters = currentAction?.parameters || [];
  const commonParameters = metadata?.commonParameters || [];

  const handleConfigChange = (field: string, value: any) => {
    const newConfig = { ...nodeConfig, [field]: value };
    setNodeConfig(newConfig);
    
    if (selectedNodeId) {
      updateNode(selectedNodeId, {
        ...selectedNode?.data,
        config: newConfig,
      });
    }
  };

  const handleBindingChange = (field: string, binding: any) => {
    if (selectedNodeId) {
      updateNode(selectedNodeId, {
        ...selectedNode?.data,
        bindings: {
          ...(selectedNode?.data?.bindings || {}),
          [field]: binding,
        },
      });
    }
  };

  const handleDelete = () => {
    if (selectedNodeId && confirm('このノードを削除しますか？')) {
      deleteNode(selectedNodeId);
      onClose();
    }
  };

  if (!isOpen || !selectedNode) {
    console.log('FloatingConfigPanel: Not rendering - isOpen:', isOpen, 'selectedNode:', !!selectedNode);
    return null;
  }
  
  // Only require schema if not using action-based configuration
  if (!metadata?.actions && !schema) {
    console.log('FloatingConfigPanel: Not rendering - no actions or schema. metadata?.actions:', !!metadata?.actions, 'schema:', !!schema);
    return null;
  }
  
  console.log('FloatingConfigPanel: Rendering panel!');

  return (
    <AnimatePresence>
      <motion.div
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'spring', damping: 25, stiffness: 300 }}
        className="absolute right-0 top-0 h-full w-80 z-[10000] bg-white workflow-config-panel"
      >
        <Card className="h-full rounded-none shadow-2xl border-l border-gray-200 bg-white">
          <CardBody className="p-0 overflow-y-auto bg-white">
            {/* Header */}
            <div className="sticky top-0 bg-white border-b border-gray-200 p-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-lg">{metadata?.name || schema?.title || nodeType}</h3>
                <Button
                  isIconOnly
                  size="sm"
                  variant="light"
                  onPress={onTogglePin}
                  title={isPinned ? 'Unpin' : 'Pin'}
                >
                  {isPinned ? <Pin size={16} /> : <PinOff size={16} />}
                </Button>
              </div>
              <Button
                isIconOnly
                size="sm"
                variant="light"
                onPress={onClose}
              >
                <X size={16} />
              </Button>
            </div>

            {/* Node Name */}
            <div className="p-4 border-b border-gray-100 bg-white">
              <div>
                <label className="text-xs font-medium text-gray-700 block mb-2">Node Name</label>
                <Input
                  value={String(selectedNode.data?.label || '')}
                  onChange={(e) => {
                    if (selectedNodeId) {
                      updateNode(selectedNodeId, {
                        ...selectedNode.data,
                        label: e.target.value,
                      });
                    }
                  }}
                  size="sm"
                  variant="bordered"
                  classNames={{
                    input: "text-sm",
                    inputWrapper: "bg-white",
                    innerWrapper: "bg-white",
                    mainWrapper: "w-full",
                  }}
                />
              </div>
            </div>

            {/* Action Selector - New Addition */}
            {metadata?.actions && metadata.actions.length > 0 ? (
              <div className="p-4 border-b border-gray-100 bg-white">
                <label className="text-xs font-medium text-gray-700 block mb-2">
                  アクション
                </label>
                <Select
                  selectedKeys={selectedActionId ? [selectedActionId] : []}
                  onSelectionChange={(keys) => {
                    const selected = Array.from(keys)[0] as string;
                    if (selected) handleActionChange(selected);
                  }}
                  placeholder="何をしますか？"
                  size="sm"
                  variant="bordered"
                  classNames={{
                    trigger: "bg-white",
                    popoverContent: "bg-white",
                  }}
                >
                  {/* Triggers */}
                  {groupedActions.trigger.length > 0 ? (
                    <SelectSection title="イベント" showDivider>
                      {groupedActions.trigger.map(action => (
                        <SelectItem
                          key={action.id}
                          textValue={action.label}
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-lg">{action.icon}</span>
                            <div className="flex-1">
                              <div className="font-medium">{action.label}</div>
                              <div className="text-xs text-gray-500">{action.description}</div>
                            </div>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectSection>
                  ) : null}
                  
                  {/* Queries */}
                  {groupedActions.query.length > 0 ? (
                    <SelectSection title="データ取得" showDivider>
                      {groupedActions.query.map(action => (
                        <SelectItem
                          key={action.id}
                          textValue={action.label}
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-lg">{action.icon}</span>
                            <div className="flex-1">
                              <div className="font-medium">{action.label}</div>
                              <div className="text-xs text-gray-500">{action.description}</div>
                            </div>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectSection>
                  ) : null}
                  
                  {/* Actions */}
                  {groupedActions.action.length > 0 ? (
                    <SelectSection title="データ操作">
                      {groupedActions.action.map(action => (
                        <SelectItem
                          key={action.id}
                          textValue={action.label}
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-lg">{action.icon}</span>
                            <div className="flex-1">
                              <div className="font-medium">{action.label}</div>
                              <div className="text-xs text-gray-500">{action.description}</div>
                            </div>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectSection>
                  ) : null}
                </Select>
                
                {/* Show current action info */}
                {currentAction && (
                  <div className="mt-2">
                    <Chip
                      size="sm"
                      variant="flat"
                      color={currentAction.availability.requiresInput ? "warning" : "success"}
                    >
                      {currentAction.availability.requiresInput ? "入力が必要" : "独立動作可能"}
                    </Chip>
                  </div>
                )}
              </div>
            ) : null}
            
            {/* Configuration Fields - Action Parameters */}
            <div className="p-4 space-y-4 bg-white">
              {/* Common Parameters */}
              {commonParameters.length > 0 ? (
                <>
                  <div className="text-xs font-semibold text-gray-600 uppercase">共通設定</div>
                  {commonParameters.map((param) => (
                    <div key={param.id}>
                      <label className="text-xs font-medium text-gray-700 block mb-2">
                        {param.name}
                        {param.required && <span className="text-red-500 ml-1">*</span>}
                      </label>
                      {param.type === 'string' && !param.sensitive && (
                        <Input
                          type="text"
                          value={nodeConfig[param.id] || ''}
                          onChange={(e) => handleConfigChange(param.id, e.target.value)}
                          placeholder={param.description}
                          size="sm"
                          variant="bordered"
                          classNames={{
                            input: "text-sm",
                            inputWrapper: "bg-white",
                          }}
                        />
                      )}
                      {param.sensitive && (
                        <Input
                          type="password"
                          value={nodeConfig[param.id] || ''}
                          onChange={(e) => handleConfigChange(param.id, e.target.value)}
                          placeholder={param.description}
                          size="sm"
                          variant="bordered"
                          classNames={{
                            input: "text-sm",
                            inputWrapper: "bg-white",
                          }}
                        />
                      )}
                    </div>
                  ))}
                  <Divider className="my-4" />
                </>
              ) : null}
              
              {/* Action-specific Parameters */}
              {actionParameters.length > 0 ? (
                <>
                  <div className="text-xs font-semibold text-gray-600 uppercase">アクション設定</div>
                  {actionParameters.map((param) => (
                    <div key={param.id}>
                      <label className="text-xs font-medium text-gray-700 block mb-2">
                        {param.name}
                        {param.required && <span className="text-red-500 ml-1">*</span>}
                      </label>
                      {/* Render input based on parameter type */}
                      {param.type === 'string' && (
                        <DataSelector
                          nodeId={selectedNodeId!}
                          parameterId={param.id}
                          parameterName={param.name}
                          parameterType={param.type}
                          connectedNodes={connectedNodes}
                          currentValue={nodeConfig[param.id] || ''}
                          currentBinding={selectedNode?.data?.bindings?.[param.id]}
                          onBindingChange={(binding) => handleBindingChange(param.id, binding)}
                          onValueChange={(value) => handleConfigChange(param.id, value)}
                        />
                      )}
                      {param.type === 'number' && (
                        <Input
                          type="number"
                          value={nodeConfig[param.id] || ''}
                          onChange={(e) => handleConfigChange(param.id, Number(e.target.value))}
                          placeholder={param.description}
                          size="sm"
                          variant="bordered"
                          min={param.min}
                          max={param.max}
                        />
                      )}
                      {param.type === 'boolean' && (
                        <Switch
                          isSelected={nodeConfig[param.id] || false}
                          onValueChange={(value) => handleConfigChange(param.id, value)}
                          size="sm"
                        >
                          {param.description}
                        </Switch>
                      )}
                      {param.type === 'select' && (
                        <Select
                          selectedKeys={nodeConfig[param.id] ? [nodeConfig[param.id]] : []}
                          onSelectionChange={(keys) => {
                            const value = Array.from(keys)[0];
                            handleConfigChange(param.id, value);
                          }}
                          placeholder={param.description}
                          size="sm"
                          variant="bordered"
                        >
                          {param.options ? param.options.map((option) => (
                            <SelectItem key={option.value}>
                              {option.label}
                            </SelectItem>
                          )) : null}
                        </Select>
                      )}
                    </div>
                  ))}
                </>
              ) : null}
              
              {/* Legacy schema-based fields (for backward compatibility) */}
              {schema && !metadata?.actions && schema.fields.map((field) => (
                <div key={field.name} className="mb-4">
                  {field.type === 'text' || field.type === 'number' ? (
                    <div>
                      <label className="text-xs font-medium text-gray-700 block mb-2">{field.label}</label>
                      <Input
                        type={field.type}
                        value={nodeConfig[field.name] || ''}
                        onChange={(e) => handleConfigChange(field.name, e.target.value)}
                        placeholder={field.placeholder}
                        size="sm"
                        variant="bordered"
                        classNames={{
                          input: "text-sm",
                          inputWrapper: "bg-white",
                          innerWrapper: "bg-white",
                          mainWrapper: "w-full",
                        }}
                      />
                    </div>
                  ) : field.type === 'select' ? (
                    <div>
                      <label className="text-xs font-medium text-gray-700 block mb-2">{field.label}</label>
                      <Select
                        selectedKeys={nodeConfig[field.name] ? [nodeConfig[field.name]] : []}
                        onSelectionChange={(keys) => {
                          const value = Array.from(keys)[0];
                          handleConfigChange(field.name, value);
                        }}
                        size="sm"
                        variant="bordered"
                        classNames={{
                          trigger: "bg-white",
                          listbox: "bg-white",
                          popoverContent: "bg-white",
                          mainWrapper: "w-full",
                        }}
                      >
                      {field.options ? field.options.map((option: string) => (
                        <SelectItem key={option} className="bg-white hover:bg-gray-50">
                          {option}
                        </SelectItem>
                      )) : null}
                      </Select>
                    </div>
                  ) : field.type === 'switch' ? (
                    <div className="flex items-center justify-between py-2">
                      <label className="text-xs font-medium text-gray-700">{field.label}</label>
                      <Switch
                        isSelected={nodeConfig[field.name] || false}
                        onValueChange={(value) => handleConfigChange(field.name, value)}
                        size="sm"
                      />
                    </div>
                  ) : field.type === 'slider' ? (
                    <div>
                      <label className="text-xs font-medium text-gray-700 block mb-2">{field.label}</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="range"
                          min={field.min}
                          max={field.max}
                          value={nodeConfig[field.name] || 50}
                          onChange={(e) => handleConfigChange(field.name, e.target.value)}
                          className="flex-1"
                        />
                        <span className="text-sm text-gray-600 w-12 text-right">
                          {nodeConfig[field.name] || 50}%
                        </span>
                      </div>
                    </div>
                  ) : field.type === 'textarea' ? (
                    <div>
                      <label className="text-xs font-medium text-gray-700 block mb-2">{field.label}</label>
                      <textarea
                        value={nodeConfig[field.name] || ''}
                        onChange={(e) => handleConfigChange(field.name, e.target.value)}
                        placeholder={field.placeholder}
                        className="w-full p-2 text-sm border border-gray-200 rounded-lg resize-none bg-white focus:border-blue-500 focus:outline-none"
                        rows={3}
                      />
                    </div>
                  ) : null}
                </div>
              ))}
            </div>

            {/* Help Section */}
            <div className="p-4 border-t border-gray-100 bg-white">
              <div className="flex items-start gap-2 text-sm text-gray-600">
                <HelpCircle size={16} className="mt-0.5" />
                <div>
                  <p className="font-medium mb-1">Help</p>
                  <p className="text-xs">
                    {nodeType === 'webhook' && 'Send and receive webhooks, handle HTTP requests with custom headers and authentication.'}
                    {nodeType === 'slack' && 'Send notifications and images to Slack channels using webhooks.'}
                    {nodeType === 'cloudinary' && 'Advanced image processing and optimization with Cloudinary\'s cloud-based service.'}
                    {nodeType === 'openai' && 'AI-powered image analysis with Vision API and generation with DALL-E.'}
                    {nodeType === 'google-drive' && 'Connect to Google Drive for storing and retrieving images from the cloud.'}
                    {!['webhook', 'slack', 'cloudinary', 'openai', 'google-drive'].includes(nodeType || '') && 'Configure settings for this node.'}
                  </p>
                </div>
              </div>
            </div>

            {/* Delete Button */}
            <div className="p-4 border-t border-gray-100 bg-white">
              <Button
                color="danger"
                variant="flat"
                size="sm"
                className="w-full"
                startContent={<Trash2 size={16} />}
                onPress={handleDelete}
              >
                Delete Node
              </Button>
            </div>
          </CardBody>
        </Card>
      </motion.div>
    </AnimatePresence>
  );
}