import { useCallback, useRef, useState, useEffect } from 'react';
import {
  ReactFlow,
  MiniMap,
  Controls,
  Background,
  BackgroundVariant,
  ReactFlowProvider,
  useReactFlow,
  ConnectionMode,
  Panel,
  addEdge,
  useKeyPress,
} from '@xyflow/react';
import type { Connection, Edge, Node, ReactFlowInstance, OnConnectStart, ConnectionLineType } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import '../../../../styles/workflow-editor.css';
import { Button } from '@heroui/react';
import { Save, Trash2, HelpCircle, Info } from 'lucide-react';
import { nodeUIRegistry } from '../../../../lib/node-ui-registry';
import { initializeNodeRegistry } from '../../../../lib/node-registry-adapter';
import { useWorkflowStore } from '../../../../stores/workflowStore';
// import { useConnectionValidation } from '../../../../hooks/useConnectionValidation';
import ContextMenu from '../../../../components/workflow-editor/ContextMenu';
import CommandPalette from '../../../../components/workflow-editor/CommandPalette';
import SmartConnectionMenu from '../../../../components/workflow-editor/SmartConnectionMenu';
import { HelpOverlay } from '../../../../components/workflow-editor/HelpOverlay';
import { ConnectionRulesPanel } from '../../../../components/workflow-editor/ConnectionRulesPanel';
import FloatingConfigPanel from '../../../../components/workflow-editor/FloatingConfigPanel';

interface WorkflowEditorProps {
  workflowId: string;
}

function WorkflowEditorContent({ workflowId }: WorkflowEditorProps) {
  const reactFlowWrapper = useRef<HTMLDivElement>(null);
  const nodeTypes = nodeUIRegistry.getNodeTypes();
  const [, setReactFlowInstance] = useState<ReactFlowInstance | null>(null);
  const [selectedNodes, setSelectedNodes] = useState<Node[]>([]);
  const [selectedNode, setSelectedNode] = useState<Node | null>(null);
  const [selectedEdges, setSelectedEdges] = useState<Edge[]>([]);
  const { screenToFlowPosition } = useReactFlow();
  const [connectingNodeId, setConnectingNodeId] = useState<{
    nodeId: string | null;
    handleId: string | null;
    handleType: 'source' | 'target' | null;
  }>({ nodeId: null, handleId: null, handleType: null });
  // const { getCompatiblePorts } = useConnectionValidation();

  // Context menu state
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [helpOverlayOpen, setHelpOverlayOpen] = useState(false);
  const [connectionRulesOpen, setConnectionRulesOpen] = useState(false);
  const [configPanelOpen, setConfigPanelOpen] = useState(false);
  const [configPanelPinned, setConfigPanelPinned] = useState(false);
  const [smartConnectionMenu, setSmartConnectionMenu] = useState<{
    x: number;
    y: number;
    sourceNodeId: string;
    sourceHandle?: string;
  } | null>(null);

  const {
    nodes,
    edges,
    loadWorkflow,
    setNodes,
    setEdges,
    onNodesChange,
    onEdgesChange,
    selectNode,
    deleteNode,
    isDirty,
    saveWorkflow,
    isLoading,
    error,
  } = useWorkflowStore();

  // Keyboard shortcuts
  const deleteKeyPressed = useKeyPress(['Delete', 'Backspace']);
  const commandKeyPressed = useKeyPress(['Meta+k', 'Control+k']);

  useEffect(() => {
    // Initialize node registry with metadata from packages
    initializeNodeRegistry();
    
    loadWorkflow(workflowId);
  }, [workflowId, loadWorkflow]);

  // Handle command palette shortcut
  useEffect(() => {
    if (commandKeyPressed) {
      setCommandPaletteOpen(true);
    }
  }, [commandKeyPressed]);

  // Handle deletion when Delete key is pressed
  useEffect(() => {
    if (deleteKeyPressed && selectedNodes.length > 0) {
      selectedNodes.forEach((node) => {
        deleteNode(node.id);
      });
      setSelectedNodes([]);
    }
  }, [deleteKeyPressed, selectedNodes, deleteNode]);

  // Handle selection changes
  const onSelectionChange = useCallback(
    (params: { nodes: Node[]; edges: Edge[] }) => {
      setSelectedNodes(params.nodes);
      setSelectedEdges(params.edges);
      setSelectedNode(params.nodes.length === 1 ? params.nodes[0] : null);
      if (params.nodes.length === 1) {
        selectNode(params.nodes[0].id);
      } else {
        selectNode(null);
      }
    },
    [selectNode],
  );

  // Handle manual deletion
  const handleDeleteSelected = useCallback(() => {
    selectedNodes.forEach((node) => {
      deleteNode(node.id);
    });
    // Also remove selected edges
    const newEdges = edges.filter((edge) => !selectedEdges.some((se) => se.id === edge.id));
    setEdges(newEdges);
    setSelectedNodes([]);
    setSelectedEdges([]);
  }, [selectedNodes, selectedEdges, edges, deleteNode, setEdges]);

  // Handle save
  const handleSave = useCallback(async () => {
    try {
      await saveWorkflow();
      // Show success notification - you might want to use a toast library
      console.log('Workflow saved successfully');
    } catch (error) {
      console.error('Failed to save workflow:', error);
    }
  }, [saveWorkflow]);

  const onConnect = useCallback(
    (params: Connection | Edge) => {
      console.log('onConnect called with:', params);
      
      // Validate connection parameters
      if (!params.source || !params.target) {
        console.warn('Invalid connection: missing source or target');
        return;
      }

      // Check for self-loops
      if (params.source === params.target) {
        console.warn('Cannot connect a node to itself');
        return;
      }

      // Default handle IDs if not provided
      const sourceHandle = params.sourceHandle || 'output';
      const targetHandle = params.targetHandle || 'input';

      // Validate handle types - source must be "output", target must be "input"
      if (sourceHandle !== 'output' || targetHandle !== 'input') {
        console.warn('Invalid handle connection: can only connect from output to input');
        return;
      }

      // Get source and target nodes
      const sourceNode = nodes.find(n => n.id === params.source);
      const targetNode = nodes.find(n => n.id === params.target);
      
      if (!sourceNode || !targetNode) {
        console.warn('Source or target node not found');
        return;
      }

      // Check if connection already exists
      const existingConnection = edges.find(
        (edge) => 
          edge.source === params.source && 
          edge.target === params.target &&
          edge.sourceHandle === sourceHandle &&
          edge.targetHandle === targetHandle
      );

      if (existingConnection) {
        console.warn('Connection already exists');
        return;
      }

      const newEdge = {
        ...params,
        id: `${params.source}-${sourceHandle}-${params.target}-${targetHandle}`,
        sourceHandle,
        targetHandle,
        type: 'smoothstep',
        animated: true,
        style: { stroke: '#3b82f6', strokeWidth: 3 },
      };

      console.log('Creating new edge:', newEdge);
      const newEdges = addEdge(newEdge as Edge, edges);
      setEdges(newEdges);
      console.log('Edges after update:', newEdges);
    },
    [edges, nodes, setEdges],
  );

  // Handle edge connection start - for smart connection
  const onConnectStart: OnConnectStart = useCallback((_event, params) => {
    // Store the source node for smart connection
    setConnectingNodeId(params);
  }, []);

  // Handle edge connection end - show smart menu if no target
  const onConnectEnd = useCallback(
    (event: MouseEvent | TouchEvent) => {
      const target = event.target as Element;
      const isPane = target.classList.contains('react-flow__pane');
      
      if (isPane && 'clientX' in event && connectingNodeId.nodeId) {
        // Show smart connection menu at cursor position
        const bounds = reactFlowWrapper.current?.getBoundingClientRect();
        if (bounds) {
          setSmartConnectionMenu({
            x: event.clientX - bounds.left,
            y: event.clientY - bounds.top,
            sourceNodeId: connectingNodeId.nodeId,
            sourceHandle: connectingNodeId.handleId || undefined,
          });
        }
      }
      
      // Reset connecting node
      setConnectingNodeId({ nodeId: null, handleId: null, handleType: null });
    },
    [connectingNodeId],
  );

  // Handle right-click context menu
  const onContextMenu = useCallback((event: React.MouseEvent) => {
    event.preventDefault();
    
    const bounds = reactFlowWrapper.current?.getBoundingClientRect();
    if (bounds) {
      setContextMenu({
        x: event.clientX - bounds.left,
        y: event.clientY - bounds.top,
      });
    }
  }, []);

  // Add node at position
  const addNodeAtPosition = useCallback(
    (nodeType: string, position: { x: number; y: number }) => {
      // Get metadata for the node type
      const metadata = nodeUIRegistry.getNodeMetadata(nodeType);
      
      console.log('Adding node:', nodeType, 'Metadata:', metadata);
      console.log('Available nodes in registry:', nodeUIRegistry.getAllNodes().map(n => n.id));
      
      // Ensure metadata is serializable by creating a deep clone
      const serializedMetadata = metadata ? JSON.parse(JSON.stringify(metadata)) : undefined;
      
      const newNode: Node = {
        id: `${nodeType}_${Date.now()}`,
        type: nodeType,
        position,
        data: { 
          label: metadata?.name || nodeType.charAt(0).toUpperCase() + nodeType.slice(1),
          type: nodeType,
          // Include metadata for generic nodes - use serialized version
          metadata: serializedMetadata,
          parameters: {},
          status: 'idle',
          mode: metadata?.defaultMode
        },
      };

      setNodes([...nodes, newNode]);
      setContextMenu(null);
      setSmartConnectionMenu(null);
    },
    [nodes, setNodes],
  );

  // Handle drop from node palette
  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();

      const nodeType = event.dataTransfer.getData('application/reactflow');
      
      // Check if the dropped element is valid
      if (typeof nodeType === 'undefined' || !nodeType) {
        return;
      }

      const position = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });

      addNodeAtPosition(nodeType, position);
    },
    [screenToFlowPosition, addNodeAtPosition],
  );

  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  // Handle node addition from command palette
  const handleCommandPaletteAction = useCallback(
    (action: { type: string; nodeType?: string }) => {
      if (action.type === 'addNode' && action.nodeType) {
        // Add node at center of viewport
        const centerPosition = screenToFlowPosition({
          x: window.innerWidth / 2,
          y: window.innerHeight / 2,
        });
        addNodeAtPosition(action.nodeType, centerPosition);
      }
      setCommandPaletteOpen(false);
    },
    [screenToFlowPosition, addNodeAtPosition],
  );

  const onNodeClick = useCallback(
    (_event: React.MouseEvent, node: Node) => {
      console.log('Node clicked:', node);
      selectNode(node.id);
      setConfigPanelOpen(true);
    },
    [selectNode],
  );

  const onNodeDoubleClick = useCallback(
    (_event: React.MouseEvent, node: Node) => {
      selectNode(node.id);
      setConfigPanelOpen(true);
    },
    [selectNode],
  );

  // Validate connection before creation
  const isValidConnection = useCallback((connection: Connection) => {
    console.log('Validating connection:', connection);
    
    if (!connection.source || !connection.target) {
      console.log('Invalid: missing source or target');
      return false;
    }
    
    // Self-loop check
    if (connection.source === connection.target) {
      console.log('Invalid: self-loop');
      return false;
    }
    
    // Allow connections with or without explicit handle IDs
    // React Flow should default them to the correct values
    const sourceHandle = connection.sourceHandle || 'output';
    const targetHandle = connection.targetHandle || 'input';
    
    // Check if the source handle is "output" and target handle is "input"
    // In our standardized system, all nodes have exactly one input and one output
    if (sourceHandle !== 'output' || targetHandle !== 'input') {
      console.log('Invalid handle types:', sourceHandle, targetHandle);
      return false;
    }
    
    const sourceNode = nodes.find(n => n.id === connection.source);
    const targetNode = nodes.find(n => n.id === connection.target);
    
    if (!sourceNode || !targetNode) {
      console.log('Invalid: nodes not found', { sourceNode, targetNode });
      return false;
    }
    
    // For now, allow all connections between valid nodes with correct handle types
    // Future enhancement: Add type-based validation based on node metadata
    console.log('Connection is valid!');
    return true;
  }, [nodes]);

  return (
    <div className="w-full h-full bg-gray-50 relative workflow-editor-container" ref={reactFlowWrapper}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onConnectStart={onConnectStart}
        onConnectEnd={onConnectEnd}
        onInit={setReactFlowInstance}
        onNodeClick={onNodeClick}
        onNodeDoubleClick={onNodeDoubleClick}
        onSelectionChange={onSelectionChange}
        onContextMenu={onContextMenu}
        onDrop={onDrop}
        onDragOver={onDragOver}
        nodeTypes={nodeTypes}
        isValidConnection={(connection) => isValidConnection(connection as Connection)}
        nodesDraggable={true}
        nodesConnectable={true}
        elementsSelectable={true}
        selectNodesOnDrag={false}
        connectionMode={ConnectionMode.Loose}
        snapToGrid={true}
        snapGrid={[15, 15]}
        deleteKeyCode={['Delete', 'Backspace']}
        defaultEdgeOptions={{
          type: 'smoothstep',
          animated: true,
          style: { stroke: '#3b82f6', strokeWidth: 3 },
        }}
        connectionLineType={'smoothstep' as ConnectionLineType}
        connectionLineStyle={{
          stroke: '#3b82f6',
          strokeWidth: 2,
        }}
        fitView
        fitViewOptions={{
          padding: 0.2,
          includeHiddenNodes: false,
        }}
        proOptions={{ hideAttribution: true }}
        className="bg-white"
        style={{ isolation: 'isolate' }}
      >
          <Background
            variant={BackgroundVariant.Cross}
            gap={20}
            size={1}
            color="#e5e7eb"
            className="bg-gradient-to-br from-slate-50 to-blue-50"
          />
          <Controls
            className="bg-white border border-gray-300 rounded-lg shadow-sm"
            showZoom={true}
            showFitView={true}
            showInteractive={true}
          />
          <MiniMap
            className="bg-white border border-gray-300 rounded-lg shadow-sm"
            nodeColor={(node) => {
              // Use metadata category colors for unified nodes
              const metadata = nodeUIRegistry.getNodeMetadata(node.type || '');
              if (metadata) {
                switch (metadata.category) {
                  case 'Storage':
                    return '#4285F4';
                  case 'Processing':
                    return '#34A853';
                  case 'AI':
                    return '#EA4335';
                  case 'Communication':
                    return '#FBBC04';
                  default:
                    return '#6b7280';
                }
              }
              return '#6b7280';
            }}
            maskColor="rgba(255, 255, 255, 0.8)"
            position="bottom-left"
          />
          <Panel
            position="top-left"
            className="bg-white/80 backdrop-blur px-3 py-2 rounded-lg shadow-sm border border-gray-200"
          >
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                <span>Editor Ready</span>
                {isDirty && <span className="text-orange-500 text-xs">(Unsaved)</span>}
              </div>
              <div className="flex gap-2">
                {selectedNodes.length > 0 && (
                  <Button
                    size="sm"
                    color="danger"
                    variant="flat"
                    startContent={<Trash2 size={16} />}
                    onPress={handleDeleteSelected}
                  >
                    Delete ({selectedNodes.length})
                  </Button>
                )}
                <Button
                  size="sm"
                  color="default"
                  variant="flat"
                  startContent={<HelpCircle size={16} />}
                  onPress={() => setHelpOverlayOpen(true)}
                >
                  Help
                </Button>
                <Button
                  size="sm"
                  color="default"
                  variant="flat"
                  startContent={<Info size={16} />}
                  onPress={() => setConnectionRulesOpen(!connectionRulesOpen)}
                  className={connectionRulesOpen ? 'bg-primary-100' : ''}
                >
                  Rules
                </Button>
              </div>
              {error && <div className="text-xs text-red-500">Error: {error}</div>}
            </div>
          </Panel>
          
          {/* Connection Rules Panel Modal */}
          <ConnectionRulesPanel 
            selectedNode={selectedNode}
            isOpen={connectionRulesOpen}
            onClose={() => setConnectionRulesOpen(false)}
          />
        </ReactFlow>

        {/* Context Menu */}
        {contextMenu && (
          <ContextMenu
            x={contextMenu.x}
            y={contextMenu.y}
            onAddNode={(nodeType) => {
              const position = screenToFlowPosition({
                x: contextMenu.x,
                y: contextMenu.y,
              });
              addNodeAtPosition(nodeType, position);
            }}
            onClose={() => setContextMenu(null)}
          />
        )}

        {/* Command Palette */}
        <CommandPalette
          isOpen={commandPaletteOpen}
          onClose={() => setCommandPaletteOpen(false)}
          onAction={handleCommandPaletteAction}
        />

        {/* Smart Connection Menu */}
        {smartConnectionMenu && (
          <SmartConnectionMenu
            x={smartConnectionMenu.x}
            y={smartConnectionMenu.y}
            sourceNodeId={smartConnectionMenu.sourceNodeId}
            onSelectNode={(nodeType) => {
              const position = screenToFlowPosition({
                x: smartConnectionMenu.x,
                y: smartConnectionMenu.y,
              });
              addNodeAtPosition(nodeType, position);
              // TODO: Auto-connect to source node
            }}
            onClose={() => setSmartConnectionMenu(null)}
          />
        )}
        
        {/* Help Overlay */}
        <HelpOverlay
          isOpen={helpOverlayOpen}
          onClose={() => setHelpOverlayOpen(false)}
        />
        
        {/* Node Configuration Panel */}
        <FloatingConfigPanel
          isOpen={configPanelOpen}
          isPinned={configPanelPinned}
          onTogglePin={() => setConfigPanelPinned(!configPanelPinned)}
          onClose={() => {
            setConfigPanelOpen(false);
            setConfigPanelPinned(false);
          }}
        />
      </div>
  );
}

export default function WorkflowEditor(props: WorkflowEditorProps) {
  return (
    <ReactFlowProvider>
      <WorkflowEditorContent {...props} />
    </ReactFlowProvider>
  );
}
