import { describe, it, expect, vi } from 'vitest';
import {
  BaseNode,
  type NodeContext,
  type NodeExecutionResult,
  type NodeInput,
  type NodeMetadata,
} from '../src';

class TestNode extends BaseNode {
  async execute(inputs: NodeInput, context: NodeContext): Promise<NodeExecutionResult> {
    return {
      outputs: {
        result: inputs.value * 2,
      },
    };
  }
}

describe('BaseNode', () => {
  const metadata: NodeMetadata = {
    id: 'test-node',
    name: 'Test Node',
    description: 'A test node',
    version: '1.0.0',
    type: 'processor',
    category: 'Test',
    inputs: [{ id: 'value', name: 'Value', type: 'number', required: true }],
    outputs: [{ id: 'result', name: 'Result', type: 'number' }],
    parameters: [
      { id: 'multiplier', name: 'Multiplier', type: 'number', defaultValue: 2 },
      { id: 'enabled', name: 'Enabled', type: 'boolean', defaultValue: true },
    ],
  };

  const context: NodeContext = {
    workflowId: 'workflow-1',
    executionId: 'execution-1',
    nodeId: 'node-1',
    logger: {
      debug: vi.fn(),
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
    },
    storage: {
      get: vi.fn(),
      set: vi.fn(),
      delete: vi.fn(),
    },
  };

  it('should initialize with metadata', () => {
    const node = new TestNode(metadata);
    expect(node.getMetadata()).toEqual(metadata);
  });

  it('should initialize parameters with default values', () => {
    const node = new TestNode(metadata);
    expect(node.getParameter('multiplier')).toBe(2);
    expect(node.getParameter('enabled')).toBe(true);
  });

  it('should set and get parameters', () => {
    const node = new TestNode(metadata);
    node.setParameter('multiplier', 3);
    expect(node.getParameter('multiplier')).toBe(3);
  });

  it('should validate parameter types', () => {
    const node = new TestNode(metadata);
    expect(() => node.setParameter('multiplier', 'invalid')).toThrow();
    expect(() => node.setParameter('enabled', 'invalid')).toThrow();
  });

  it('should validate required inputs', async () => {
    const node = new TestNode(metadata);
    await expect(node.validate({}, context)).rejects.toThrow("Required input 'value' is missing");
  });

  it('should execute successfully', async () => {
    const node = new TestNode(metadata);
    const result = await node.execute({ value: 5 }, context);
    expect(result.outputs.result).toBe(10);
  });
});
