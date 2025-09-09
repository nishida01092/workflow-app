import { create } from 'zustand';
import type { Node, Edge, NodeChange, EdgeChange } from '@xyflow/react';
import { applyNodeChanges, applyEdgeChanges } from '@xyflow/react';
import { workflowsApi } from '../lib/api-client';
import { nodeUIRegistry } from '../lib/node-ui-registry';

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

interface WorkflowState {
  id: string | null;
  name: string;
  status: 'draft' | 'active' | 'inactive';
  nodes: Node[];
  edges: Edge[];
  isDirty: boolean;
  selectedNodeId: string | null;
  isLoading: boolean;
  error: string | null;
  dataBindings: Map<string, Record<string, DataBinding>>; // nodeId -> parameterId -> binding
}

interface WorkflowActions {
  loadWorkflow: (id: string) => void;
  setNodes: (nodes: Node[]) => void;
  setEdges: (edges: Edge[]) => void;
  onNodesChange: (changes: NodeChange[]) => void;
  onEdgesChange: (changes: EdgeChange[]) => void;
  addNode: (node: Node) => void;
  addEdge: (edge: Edge) => void;
  updateNode: (nodeId: string, data: Partial<Node['data']>) => void;
  deleteNode: (nodeId: string) => void;
  selectNode: (nodeId: string | null) => void;
  setStatus: (status: 'draft' | 'active' | 'inactive') => void;
  saveWorkflow: () => Promise<void>;
  resetWorkflow: () => void;
  updateNodeBinding: (nodeId: string, parameterId: string, binding: DataBinding | null) => void;
  getNodeBindings: (nodeId: string) => Record<string, DataBinding> | undefined;
  getConnectedNodes: (nodeId: string) => Node[];
}

const initialState: WorkflowState = {
  id: null,
  name: 'Untitled Workflow',
  status: 'draft',
  nodes: [],
  edges: [],
  isDirty: false,
  selectedNodeId: null,
  isLoading: false,
  error: null,
  dataBindings: new Map(),
};

export const useWorkflowStore = create<WorkflowState & WorkflowActions>((set, get) => ({
  ...initialState,

  loadWorkflow: async (id: string) => {
    set({ isLoading: true, error: null });

    try {
      const workflow = await workflowsApi.get(id);

      // Convert workflow nodes and edges to React Flow format
      // Handle empty or undefined nodes array
      const nodes: Node[] = ((workflow as any).nodes || [])
        .filter((node: any) => node && node.id) // Filter out invalid nodes
        .map((node: any) => {
          // Use node type as-is for unified nodes
          const nodeType = node.type || 'google-drive';
          
          // Get metadata for generic nodes
          const metadata = nodeUIRegistry.getNodeMetadata(nodeType);
          
          return {
            id: node.id,
            type: nodeType,
            position: node.position || { x: 250, y: 100 },
            data: {
              ...node.config,
              label: node.config?.label || metadata?.name || node.type || 'Node',
              type: node.type,
              // Include metadata for generic nodes
              metadata,
              parameters: node.config?.parameters || {},
              status: node.config?.status || 'idle',
              mode: node.config?.mode || metadata?.defaultMode,
            },
          };
        });

      // Handle empty or undefined edges array
      const edges: Edge[] = ((workflow as any).edges || [])
        .filter((edge: any) => edge && edge.id && edge.source && edge.target)
        .map((edge: any) => ({
          id: edge.id,
          source: edge.source,
          target: edge.target,
          sourceHandle: edge.sourceHandle,
          targetHandle: edge.targetHandle,
          type: 'smoothstep',
          animated: true,
          style: { stroke: '#3b82f6', strokeWidth: 3 },
        }));

      set({
        id: (workflow as any).id,
        name: (workflow as any).name,
        status: (workflow as any).status || 'draft',
        nodes,
        edges,
        isDirty: false,
        isLoading: false,
        error: null,
      });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to load workflow',
        isLoading: false,
      });
    }
  },

  setNodes: (nodes: Node[]) => {
    set({ nodes, isDirty: true });
  },

  setEdges: (edges: Edge[]) => {
    set({ edges, isDirty: true });
  },

  onNodesChange: (changes: NodeChange[]) => {
    set((state) => ({
      nodes: applyNodeChanges(changes, state.nodes),
      isDirty: true,
    }));
  },

  onEdgesChange: (changes: EdgeChange[]) => {
    set((state) => ({
      edges: applyEdgeChanges(changes, state.edges),
      isDirty: true,
    }));
  },

  addNode: (node: Node) => {
    set((state) => ({
      nodes: [...state.nodes, node],
      isDirty: true,
    }));
  },

  addEdge: (edge: Edge) => {
    set((state) => ({
      edges: [...state.edges, edge],
      isDirty: true,
    }));
  },

  updateNode: (nodeId: string, data: Partial<Node['data']>) => {
    set((state) => ({
      nodes: state.nodes.map((n: Node) =>
        n.id === nodeId ? { ...n, data: { ...n.data, ...data } } : n,
      ),
      isDirty: true,
    }));
  },

  deleteNode: (nodeId: string) => {
    set((state) => ({
      nodes: state.nodes.filter((n: Node) => n.id !== nodeId),
      edges: state.edges.filter((e: Edge) => e.source !== nodeId && e.target !== nodeId),
      isDirty: true,
      selectedNodeId: state.selectedNodeId === nodeId ? null : state.selectedNodeId,
    }));
  },

  selectNode: (nodeId: string | null) => {
    set({ selectedNodeId: nodeId });
  },

  setStatus: (status: 'draft' | 'active' | 'inactive') => {
    set({ status, isDirty: true });
  },

  saveWorkflow: async () => {
    const state = get();
    if (!state.id) {
      throw new Error('No workflow ID');
    }

    set({ isLoading: true, error: null });

    try {
      // Convert React Flow format to API format
      // Use node types as-is (all unified nodes use kebab-case)
      const mapNodeType = (type: string): string => {
        return type;
      };

      const workflowData = {
        name: state.name,
        status: state.status, // Use the current status instead of forcing 'active'
        nodes: state.nodes.map((node) => ({
          id: node.id,
          type: mapNodeType(node.type || 'google-drive') as any,
          position: node.position,
          config: {
            ...node.data,
            label: node.data?.label || node.type || 'Node',
            parameters: node.data?.parameters || {},
            mode: node.data?.mode,
            status: node.data?.status,
          },
          validation: { valid: true },
        })),
        edges: state.edges.map((edge) => ({
          id: edge.id,
          source: edge.source,
          target: edge.target,
          sourceHandle: edge.sourceHandle || undefined,
          targetHandle: edge.targetHandle || undefined,
        })),
        config: {
          maxExecutionTime: 300,
          retryAttempts: 3,
        },
      };

      const updatedWorkflow = await workflowsApi.update(state.id, workflowData);

      set({ isDirty: false, isLoading: false, error: null, status: (updatedWorkflow as any).status || state.status });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to save workflow';
      set({
        error: errorMessage,
        isLoading: false,
      });
      throw new Error(errorMessage);
    }
  },

  resetWorkflow: () => {
    set(initialState);
  },

  updateNodeBinding: (nodeId: string, parameterId: string, binding: DataBinding | null) => {
    set((state) => {
      const bindings = new Map(state.dataBindings);
      const nodeBindings = bindings.get(nodeId) || {};
      
      if (binding) {
        nodeBindings[parameterId] = binding;
      } else {
        delete nodeBindings[parameterId];
      }
      
      if (Object.keys(nodeBindings).length > 0) {
        bindings.set(nodeId, nodeBindings);
      } else {
        bindings.delete(nodeId);
      }
      
      return { dataBindings: bindings, isDirty: true };
    });
  },

  getNodeBindings: (nodeId: string) => {
    const state = get();
    return state.dataBindings.get(nodeId);
  },

  getConnectedNodes: (nodeId: string) => {
    const state = get();
    const incomingEdges = state.edges.filter(edge => edge.target === nodeId);
    return incomingEdges.map(edge => 
      state.nodes.find(n => n.id === edge.source)
    ).filter(Boolean) as Node[];
  },
}));
