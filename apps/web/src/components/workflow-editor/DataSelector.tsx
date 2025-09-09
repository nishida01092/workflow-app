import React, { useState, useMemo, useCallback } from 'react';
import { 
  Select, 
  SelectItem, 
  Input, 
  Button, 
  Card,
  CardBody,
  Tabs,
  Tab,
  Chip,
  Divider,
  ScrollShadow,
  Popover,
  PopoverTrigger,
  PopoverContent,
} from '@heroui/react';
import { Database, Code, Link2, Search } from 'lucide-react';

interface DataBinding {
  type: 'static' | 'dynamic' | 'expression';
  static?: { value: any };
  dynamic?: {
    sourceNodeId: string;
    fieldPath: string;
    transform?: any;
    fallback?: any;
  };
  expression?: {
    code: string;
    inputs: string[];
    sandbox?: boolean;
    timeout?: number;
  };
}

interface ConnectedNodeInfo {
  nodeId: string;
  nodeType: string;
  nodeName: string;
  outputFields?: Record<string, any>;
  sampleData?: any;
}

interface DataSelectorProps {
  nodeId: string;
  parameterId: string;
  parameterName: string;
  parameterType: string;
  connectedNodes: ConnectedNodeInfo[];
  currentValue: any;
  currentBinding?: DataBinding;
  onBindingChange: (binding: DataBinding | null) => void;
  onValueChange: (value: any) => void;
  options?: Array<{ value: string; label: string }>; // For select type
}

export const DataSelector: React.FC<DataSelectorProps> = ({
  parameterName,
  parameterType,
  connectedNodes,
  currentValue,
  currentBinding,
  onBindingChange,
  onValueChange,
  options,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [bindingType, setBindingType] = useState<'static' | 'dynamic' | 'expression'>(
    currentBinding?.type || 'static'
  );
  const [selectedSourceNode, setSelectedSourceNode] = useState<string | null>(
    currentBinding?.dynamic?.sourceNodeId || null
  );
  const [selectedField, setSelectedField] = useState<string | null>(
    currentBinding?.dynamic?.fieldPath || null
  );
  const [expression, setExpression] = useState<string>(
    currentBinding?.expression?.code || ''
  );
  const [searchQuery, setSearchQuery] = useState('');
  
  // Check if there are connected nodes
  const hasConnectedNodes = connectedNodes.length > 0;
  
  // Get available fields from selected source node
  const availableFields = useMemo(() => {
    if (!selectedSourceNode) return [];
    
    const sourceNode = connectedNodes.find(n => n.nodeId === selectedSourceNode);
    if (!sourceNode) return [];
    
    const fields: Array<{ path: string; value: any; type: string }> = [];
    
    // Add output fields if available
    if (sourceNode.outputFields) {
      Object.entries(sourceNode.outputFields).forEach(([key, value]) => {
        fields.push({
          path: key,
          value: value,
          type: typeof value,
        });
      });
    }
    
    // Add sample data fields if available
    if (sourceNode.sampleData) {
      const paths = getAllPaths(sourceNode.sampleData);
      for (const path of paths) {
        if (!fields.some(f => f.path === path)) {
          const value = getValueByPath(sourceNode.sampleData, path);
          fields.push({
            path,
            value,
            type: typeof value,
          });
        }
      }
    }
    
    return fields;
  }, [selectedSourceNode, connectedNodes]);
  
  // Filter fields based on search
  const filteredFields = useMemo(() => {
    if (!searchQuery) return availableFields;
    
    return availableFields.filter(field => 
      field.path.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [availableFields, searchQuery]);
  
  // Handle binding type change
  const handleBindingTypeChange = useCallback((type: string) => {
    setBindingType(type as any);
    
    if (type === 'static') {
      // Clear binding and use static value
      onBindingChange(null);
    }
  }, [onBindingChange]);
  
  // Handle source node selection
  const handleSourceNodeChange = useCallback((nodeId: string) => {
    setSelectedSourceNode(nodeId);
    setSelectedField(null);
  }, []);
  
  // Handle field selection
  const handleFieldSelection = useCallback((fieldPath: string) => {
    setSelectedField(fieldPath);
    
    if (selectedSourceNode) {
      const binding: DataBinding = {
        type: 'dynamic',
        dynamic: {
          sourceNodeId: selectedSourceNode,
          fieldPath,
        },
      };
      onBindingChange(binding);
      setIsOpen(false);
    }
  }, [selectedSourceNode, onBindingChange]);
  
  // Handle expression save
  const handleExpressionSave = useCallback(() => {
    if (expression) {
      const binding: DataBinding = {
        type: 'expression',
        expression: {
          code: expression,
          inputs: connectedNodes.map(n => n.nodeId),
        },
      };
      onBindingChange(binding);
      setIsOpen(false);
    }
  }, [expression, connectedNodes, onBindingChange]);
  
  // Get display text for current binding
  const getBindingDisplay = () => {
    if (!currentBinding) return 'Static Value';
    
    switch (currentBinding.type) {
      case 'dynamic':
        if (currentBinding.dynamic) {
          const sourceNode = connectedNodes.find(n => n.nodeId === currentBinding.dynamic!.sourceNodeId);
          return `${sourceNode?.nodeName || 'Unknown'} → ${currentBinding.dynamic.fieldPath}`;
        }
        return 'Dynamic';
      case 'expression':
        return 'Expression';
      default:
        return 'Static Value';
    }
  };
  
  // Render based on whether there are connected nodes
  if (!hasConnectedNodes) {
    // No connected nodes - just show regular input
    return (
      <div className="w-full">
        <label className="text-sm font-medium text-gray-700 block mb-1">
          {parameterName}
        </label>
        {parameterType === 'boolean' ? (
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={currentValue || false}
              onChange={(e) => onValueChange(e.target.checked)}
              className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            />
            <span className="text-sm">{currentValue ? 'True' : 'False'}</span>
          </div>
        ) : parameterType === 'select' && options ? (
          <Select
            placeholder="Select option"
            selectedKeys={[currentValue || '']}
            onSelectionChange={(keys) => {
              const selected = Array.from(keys)[0] as string;
              onValueChange(selected);
            }}
            variant="bordered"
            size="sm"
          >
            {options.map((option) => (
              <SelectItem key={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </Select>
        ) : parameterType === 'number' ? (
          <Input
            type="number"
            value={currentValue || ''}
            onChange={(e) => onValueChange(Number(e.target.value) || 0)}
            placeholder={`Enter ${parameterType} value`}
            variant="bordered"
            size="sm"
          />
        ) : (
          <Input
            value={currentValue || ''}
            onChange={(e) => onValueChange(e.target.value)}
            placeholder={`Enter ${parameterType} value`}
            variant="bordered"
            size="sm"
          />
        )}
      </div>
    );
  }
  
  return (
    <div className="w-full">
      <label className="text-sm font-medium text-gray-700 block mb-1">
        {parameterName}
      </label>
      
      <Popover 
        isOpen={isOpen} 
        onOpenChange={setIsOpen}
        placement="bottom-start"
        showArrow={true}
      >
        <PopoverTrigger>
          <Button
            variant="bordered"
            size="sm"
            className="w-full justify-between bg-white hover:bg-gray-50 focus:bg-gray-50 focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            endContent={
              currentBinding && (
                <Chip size="sm" color="primary" variant="flat" className="bg-blue-100 text-blue-700">
                  {currentBinding.type}
                </Chip>
              )
            }
          >
            <span className="truncate">{getBindingDisplay()}</span>
          </Button>
        </PopoverTrigger>
        
        <PopoverContent className="w-[400px] p-0 bg-white/95 backdrop-blur-md shadow-xl border border-gray-200">
          <Card className="border-none shadow-none bg-white">
            <CardBody className="p-3 bg-white">
              <Tabs 
                selectedKey={bindingType}
                onSelectionChange={(key) => handleBindingTypeChange(key as string)}
                size="sm"
                className="mb-3"
              >
                <Tab 
                  key="static" 
                  title={
                    <div className="flex items-center gap-1">
                      <Database className="w-3 h-3" />
                      <span className="font-medium">Static</span>
                    </div>
                  }
                />
                <Tab 
                  key="dynamic" 
                  title={
                    <div className="flex items-center gap-1">
                      <Link2 className="w-3 h-3" />
                      <span className="font-medium">Dynamic</span>
                    </div>
                  }
                />
                <Tab 
                  key="expression" 
                  title={
                    <div className="flex items-center gap-1">
                      <Code className="w-3 h-3" />
                      <span className="font-medium">Expression</span>
                    </div>
                  }
                />
              </Tabs>
              
              <Divider className="my-2" />
              
              {bindingType === 'static' && (
                <div className="space-y-3">
                  {/* Render different inputs based on parameter type */}
                  {parameterType === 'boolean' ? (
                    <div className="flex items-center justify-between py-2">
                      <span className="text-sm">Value</span>
                      <input
                        type="checkbox"
                        checked={currentValue || false}
                        onChange={(e) => onValueChange(e.target.checked)}
                        className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                      />
                    </div>
                  ) : parameterType === 'select' && options ? (
                    <Select
                      placeholder="Select option"
                      selectedKeys={[currentValue || '']}
                      onSelectionChange={(keys) => {
                        const selected = Array.from(keys)[0] as string;
                        onValueChange(selected);
                      }}
                      variant="bordered"
                      size="sm"
                    >
                      {options.map((option) => (
                        <SelectItem key={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </Select>
                  ) : parameterType === 'number' ? (
                    <Input
                      type="number"
                      value={currentValue || ''}
                      onChange={(e) => onValueChange(Number(e.target.value) || 0)}
                      placeholder={`Enter ${parameterType} value`}
                      variant="bordered"
                      size="sm"
                    />
                  ) : (
                    <Input
                      value={currentValue || ''}
                      onChange={(e) => onValueChange(e.target.value)}
                      placeholder={`Enter ${parameterType} value`}
                      variant="bordered"
                      size="sm"
                    />
                  )}
                  <Button
                    size="sm"
                    color="primary"
                    variant="solid"
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium"
                    onPress={() => setIsOpen(false)}
                  >
                    Apply
                  </Button>
                </div>
              )}
              
              {bindingType === 'dynamic' && (
                <div className="space-y-3">
                  <Select
                    label="Source Node"
                    placeholder="Select a connected node"
                    selectedKeys={selectedSourceNode ? [selectedSourceNode] : []}
                    onSelectionChange={(keys) => {
                      const selected = Array.from(keys)[0] as string;
                      handleSourceNodeChange(selected);
                    }}
                    variant="bordered"
                    size="sm"
                  >
                    {connectedNodes.map((node) => (
                      <SelectItem key={node.nodeId}>
                        <div className="flex items-center justify-between">
                          <span>{node.nodeName}</span>
                          <Chip size="sm" variant="flat" className="bg-gray-100 text-gray-700">
                            {node.nodeType}
                          </Chip>
                        </div>
                      </SelectItem>
                    ))}
                  </Select>
                  
                  {selectedSourceNode && (
                    <>
                      <Input
                        placeholder="Search fields..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        startContent={<Search className="w-3 h-3 text-gray-400" />}
                        variant="bordered"
                        size="sm"
                      />
                      
                      <ScrollShadow className="h-48 bg-gray-50 rounded-lg p-2">
                        <div className="space-y-1">
                          {filteredFields.length > 0 ? (
                            filteredFields.map((field) => (
                              <button
                                key={field.path}
                                onClick={() => handleFieldSelection(field.path)}
                                className={`w-full text-left p-2 rounded hover:bg-blue-50 focus:bg-blue-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1 transition-all ${
                                  selectedField === field.path ? 'bg-blue-100 ring-2 ring-blue-500' : 'bg-white'
                                }`}
                              >
                                <div className="flex items-center justify-between">
                                  <div>
                                    <div className="font-medium text-sm">{field.path}</div>
                                    <div className="text-xs text-gray-500">
                                      {JSON.stringify(field.value).slice(0, 50)}...
                                    </div>
                                  </div>
                                  <Chip size="sm" variant="flat" className="bg-gray-100 text-gray-700">
                                    {field.type}
                                  </Chip>
                                </div>
                              </button>
                            ))
                          ) : (
                            <div className="text-center text-gray-500 py-4">
                              No fields available
                            </div>
                          )}
                        </div>
                      </ScrollShadow>
                    </>
                  )}
                </div>
              )}
              
              {bindingType === 'expression' && (
                <div className="space-y-3">
                  <textarea
                    value={expression}
                    onChange={(e) => setExpression(e.target.value)}
                    placeholder={`// Example: inputs.${connectedNodes[0]?.nodeId || 'node1'}.data`}
                    className="w-full h-32 p-2 border rounded-lg font-mono text-xs bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                  
                  <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                    <div className="text-xs font-medium mb-1">Available Inputs:</div>
                    <div className="flex flex-wrap gap-1">
                      {connectedNodes.map((node) => (
                        <Chip
                          key={node.nodeId}
                          size="sm"
                          variant="flat"
                          className="cursor-pointer text-xs bg-white text-gray-700 border border-gray-300 hover:bg-blue-50 hover:border-blue-300"
                          onClick={() => {
                            const newExpression = expression + `inputs.${node.nodeId}.`;
                            setExpression(newExpression);
                          }}
                        >
                          inputs.{node.nodeId}
                        </Chip>
                      ))}
                    </div>
                  </div>
                  
                  <Button
                    size="sm"
                    color="primary"
                    variant="flat"
                    className="w-full"
                    onPress={handleExpressionSave}
                  >
                    Apply Expression
                  </Button>
                </div>
              )}
            </CardBody>
          </Card>
        </PopoverContent>
      </Popover>
    </div>
  );
};

// Utility functions
function getAllPaths(obj: any, prefix = ''): string[] {
  const paths: string[] = [];
  
  if (!obj || typeof obj !== 'object') {
    return paths;
  }
  
  for (const key in obj) {
    if (obj.hasOwnProperty(key)) {
      const path = prefix ? `${prefix}.${key}` : key;
      paths.push(path);
      
      const value = obj[key];
      if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
        paths.push(...getAllPaths(value, path));
      }
    }
  }
  
  return paths;
}

function getValueByPath(obj: any, path: string): any {
  return path.split('.').reduce((acc, part) => acc?.[part], obj);
}