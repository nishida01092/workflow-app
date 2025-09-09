import type { NodeMetadata, NodePort } from './types';

export function createNodeMetadata(
  id: string,
  name: string,
  description: string,
  options: Partial<NodeMetadata> = {},
): NodeMetadata {
  return {
    id,
    name,
    description,
    version: '1.0.0',
    type: 'processor',
    category: 'General',
    inputs: [],
    outputs: [],
    ...options,
  };
}

export function createPort(
  id: string,
  name: string,
  type: NodePort['type'],
  options: Partial<NodePort> = {},
): NodePort {
  return {
    id,
    name,
    type,
    required: true,
    ...options,
  };
}

export class NodeError extends Error {
  constructor(
    message: string,
    public readonly nodeId: string,
    public override readonly cause?: Error,
  ) {
    super(message);
    this.name = 'NodeError';
  }
}
