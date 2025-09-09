import type { Node, Edge, Connection } from '@xyflow/react';

interface NodeValidationRule {
  maxInputs?: number;
  maxOutputs?: number;
  allowedInputTypes?: string[];
  allowedOutputTypes?: string[];
}

const nodeValidationRules: Record<string, NodeValidationRule> = {
  webhook: {
    maxInputs: 1,
    maxOutputs: 3,
    allowedOutputTypes: ['cloudinary', 'openai', 'google-drive', 'slack'],
  },
  slack: {
    maxInputs: 3,
    maxOutputs: 1,
    allowedInputTypes: ['webhook', 'cloudinary', 'openai', 'google-drive'],
  },
  cloudinary: {
    maxInputs: 1,
    maxOutputs: 3,
    allowedInputTypes: ['webhook', 'google-drive'],
    allowedOutputTypes: ['google-drive', 'slack', 'webhook'],
  },
  openai: {
    maxInputs: 1,
    maxOutputs: 3,
    allowedInputTypes: ['webhook', 'google-drive', 'cloudinary'],
    allowedOutputTypes: ['slack', 'google-drive', 'webhook'],
  },
  'google-drive': {
    maxInputs: 3,
    maxOutputs: 3,
    allowedInputTypes: ['webhook', 'cloudinary', 'openai'],
    allowedOutputTypes: ['cloudinary', 'openai', 'slack', 'webhook'],
  },
};

export function validateConnection(
  connection: Connection,
  nodes: Node[],
  edges: Edge[],
): { isValid: boolean; error?: string } {
  const sourceNode = nodes.find((n) => n.id === connection.source);
  const targetNode = nodes.find((n) => n.id === connection.target);

  if (!sourceNode || !targetNode) {
    return { isValid: false, error: 'Invalid node connection' };
  }

  // Check if connection already exists
  const existingConnection = edges.find(
    (e) => e.source === connection.source && e.target === connection.target,
  );
  if (existingConnection) {
    return { isValid: false, error: 'Connection already exists' };
  }

  // Prevent self-connections
  if (connection.source === connection.target) {
    return { isValid: false, error: 'Cannot connect node to itself' };
  }

  const sourceRules = nodeValidationRules[sourceNode.type || ''];
  const targetRules = nodeValidationRules[targetNode.type || ''];

  if (!sourceRules || !targetRules) {
    return { isValid: true }; // Allow if no rules defined
  }

  // Check output connections limit for source
  if (sourceRules.maxOutputs !== undefined) {
    const currentOutputs = edges.filter((e) => e.source === sourceNode.id).length;
    if (currentOutputs >= sourceRules.maxOutputs) {
      return {
        isValid: false,
        error: `${sourceNode.data.label} can only have ${sourceRules.maxOutputs} output(s)`,
      };
    }
  }

  // Check input connections limit for target
  if (targetRules.maxInputs !== undefined) {
    const currentInputs = edges.filter((e) => e.target === targetNode.id).length;
    if (currentInputs >= targetRules.maxInputs) {
      return {
        isValid: false,
        error: `${targetNode.data.label} can only have ${targetRules.maxInputs} input(s)`,
      };
    }
  }

  // Check allowed connection types
  if (
    sourceRules.allowedOutputTypes &&
    !sourceRules.allowedOutputTypes.includes(targetNode.type || '')
  ) {
    return {
      isValid: false,
      error: `${sourceNode.data.label} cannot connect to ${targetNode.data.label}`,
    };
  }

  if (
    targetRules.allowedInputTypes &&
    !targetRules.allowedInputTypes.includes(sourceNode.type || '')
  ) {
    return {
      isValid: false,
      error: `${targetNode.data.label} cannot receive input from ${sourceNode.data.label}`,
    };
  }

  return { isValid: true };
}

export function validateWorkflow(
  nodes: Node[],
  edges: Edge[],
): { isValid: boolean; errors: string[] } {
  const errors: string[] = [];

  // Check if workflow has at least one input node
  const inputNodes = nodes.filter((n) => 
    n.type === 'webhook' || n.type === 'google-drive'
  );
  if (inputNodes.length === 0) {
    errors.push('Workflow must have at least one input node (webhook or google-drive)');
  }

  // Check if workflow has at least one output or action node
  const outputNodes = nodes.filter((n) => 
    n.type === 'slack' || n.type === 'google-drive' || n.type === 'webhook'
  );
  if (outputNodes.length === 0) {
    errors.push('Workflow must have at least one output node');
  }

  // Check for disconnected nodes
  const connectedNodeIds = new Set<string>();
  edges.forEach((edge) => {
    connectedNodeIds.add(edge.source);
    connectedNodeIds.add(edge.target);
  });

  nodes.forEach((node) => {
    if (!connectedNodeIds.has(node.id)) {
      // Check if node is properly connected based on its type
      const hasInput = edges.some((e) => e.target === node.id);
      const hasOutput = edges.some((e) => e.source === node.id);
      
      // Webhook in trigger mode might not need inputs
      if (node.type === 'webhook' && node.data?.mode === 'trigger') {
        if (!hasOutput) {
          errors.push(`${node.data.label || node.type} must have an output connection`);
        }
      } 
      // Slack typically needs inputs but may not have outputs
      else if (node.type === 'slack') {
        if (!hasInput) {
          errors.push(`${node.data.label || node.type} must have an input connection`);
        }
      } 
      // Other nodes should have at least one connection
      else if (!hasInput && !hasOutput) {
        errors.push(`${node.data.label || node.type} is not connected`);
      }
    }
  });

  // Check for circular dependencies
  const visited = new Set<string>();
  const recursionStack = new Set<string>();

  function hasCycle(nodeId: string): boolean {
    if (recursionStack.has(nodeId)) return true;
    if (visited.has(nodeId)) return false;

    visited.add(nodeId);
    recursionStack.add(nodeId);

    const outgoingEdges = edges.filter((e) => e.source === nodeId);
    for (const edge of outgoingEdges) {
      if (hasCycle(edge.target)) return true;
    }

    recursionStack.delete(nodeId);
    return false;
  }

  inputNodes.forEach((node) => {
    if (hasCycle(node.id)) {
      errors.push('Workflow contains circular dependencies');
    }
  });

  return {
    isValid: errors.length === 0,
    errors,
  };
}
