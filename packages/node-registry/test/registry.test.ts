import { describe, it, expect, beforeEach, vi } from 'vitest';
import { NodeRegistry } from '../src/registry';
import type { BaseNode, NodeMetadata, NodeContext, NodeExecutionResult, NodeInput } from '@workflow-app/node-core';

// Mock node class for testing
class MockNode implements BaseNode {
  private metadata: NodeMetadata;

  constructor(metadata?: NodeMetadata) {
    this.metadata = metadata || {
      id: 'mock-node',
      name: 'Mock Node',
      description: 'A mock node for testing',
      version: '1.0.0',
      type: 'processor',
      category: 'test',
      inputs: [
        { id: 'input1', name: 'Input 1', type: 'string', required: true },
      ],
      outputs: [
        { id: 'output1', name: 'Output 1', type: 'string' },
      ],
      parameters: [],
    };
  }

  getMetadata(): NodeMetadata {
    return this.metadata;
  }

  setParameter(id: string, value: any): void {
    // Mock implementation
  }

  getParameter(id: string): any {
    // Mock implementation
    return null;
  }

  async validate(inputs: NodeInput, context: NodeContext): Promise<void> {
    // Mock implementation
  }

  async execute(inputs: NodeInput, context: NodeContext): Promise<NodeExecutionResult> {
    return {
      outputs: {
        output1: 'test',
      },
    };
  }
}

class MockNodeWithDifferentCategory implements BaseNode {
  private metadata: NodeMetadata;

  constructor() {
    this.metadata = {
      id: 'another-mock-node',
      name: 'Another Mock Node',
      description: 'Another mock node for testing',
      version: '1.0.0',
      type: 'processor',
      category: 'different',
      inputs: [],
      outputs: [],
      parameters: [],
    };
  }

  getMetadata(): NodeMetadata {
    return this.metadata;
  }

  setParameter(id: string, value: any): void {
    // Mock implementation
  }

  getParameter(id: string): any {
    // Mock implementation
    return null;
  }

  async validate(inputs: NodeInput, context: NodeContext): Promise<void> {
    // Mock implementation
  }

  async execute(inputs: NodeInput, context: NodeContext): Promise<NodeExecutionResult> {
    return { outputs: {} };
  }
}

describe('NodeRegistry', () => {
  let registry: NodeRegistry;

  beforeEach(() => {
    // Clear singleton instance for each test
    (NodeRegistry as any).instance = undefined;
    registry = NodeRegistry.getInstance();
  });

  describe('singleton pattern', () => {
    it('should return the same instance', () => {
      const registry1 = NodeRegistry.getInstance();
      const registry2 = NodeRegistry.getInstance();
      expect(registry1).toBe(registry2);
    });
  });

  describe('node registration', () => {
    it('should register a node', () => {
      registry.registerNode('mock-node', MockNode);
      const node = registry.getNode('mock-node');
      
      expect(node).toBeDefined();
      expect(node?.type).toBe('mock-node');
      expect(node?.category).toBe('test');
      expect(node?.metadata.name).toBe('Mock Node');
    });

    it('should create node instances', () => {
      registry.registerNode('mock-node', MockNode);
      const instance = registry.createNodeInstance('mock-node');
      
      expect(instance).toBeDefined();
      expect(instance?.getMetadata().id).toBe('mock-node');
    });

    it('should return undefined for non-existent nodes', () => {
      const node = registry.getNode('non-existent');
      const instance = registry.createNodeInstance('non-existent');
      
      expect(node).toBeUndefined();
      expect(instance).toBeUndefined();
    });
  });

  describe('node retrieval', () => {
    beforeEach(() => {
      registry.registerNode('mock-node', MockNode);
      registry.registerNode('another-node', MockNodeWithDifferentCategory);
    });

    it('should get all nodes', () => {
      const nodes = registry.getAllNodes();
      
      expect(nodes).toHaveLength(2);
      expect(nodes.map(n => n.type)).toContain('mock-node');
      expect(nodes.map(n => n.type)).toContain('another-node');
    });

    it('should get nodes by category', () => {
      const testNodes = registry.getNodesByCategory('test');
      const differentNodes = registry.getNodesByCategory('different');
      
      expect(testNodes).toHaveLength(1);
      expect(testNodes[0].type).toBe('mock-node');
      
      expect(differentNodes).toHaveLength(1);
      expect(differentNodes[0].type).toBe('another-node');
    });

    it('should get node metadata', () => {
      const metadata = registry.getNodeMetadata('mock-node');
      
      expect(metadata).toBeDefined();
      expect(metadata?.name).toBe('Mock Node');
      expect(metadata?.category).toBe('test');
    });

    it('should get available node types', () => {
      const types = registry.getAvailableNodeTypes();
      
      expect(types).toHaveLength(2);
      expect(types).toContain('mock-node');
      expect(types).toContain('another-node');
    });
  });

  describe('node catalog', () => {
    beforeEach(() => {
      registry.registerNode('mock-node', MockNode);
      registry.registerNode('another-node', MockNodeWithDifferentCategory);
    });

    it('should generate node catalog', () => {
      const catalog = registry.getNodeCatalog();
      
      expect(catalog.categories).toHaveLength(2);
      expect(catalog.categories).toContain('test');
      expect(catalog.categories).toContain('different');
      
      expect(catalog.nodes).toHaveLength(2);
      
      const mockNode = catalog.nodes.find(n => n.type === 'mock-node');
      expect(mockNode).toBeDefined();
      expect(mockNode?.name).toBe('Mock Node');
      expect(mockNode?.description).toBe('A mock node for testing');
      expect(mockNode?.category).toBe('test');
      expect(mockNode?.inputs).toBe(1);
      expect(mockNode?.outputs).toBe(1);
      
      const anotherNode = catalog.nodes.find(n => n.type === 'another-node');
      expect(anotherNode).toBeDefined();
      expect(anotherNode?.inputs).toBe(0);
      expect(anotherNode?.outputs).toBe(0);
    });

    it('should handle nodes without inputs/outputs', () => {
      class MinimalNode implements BaseNode {
        getMetadata(): NodeMetadata {
          return {
            id: 'minimal',
            name: 'Minimal',
            description: 'Minimal node',
            version: '1.0.0',
            type: 'processor',
            category: 'minimal',
          } as NodeMetadata;
        }

        setParameter(id: string, value: any): void {}
        getParameter(id: string): any { return null; }
        async validate(inputs: NodeInput, context: NodeContext): Promise<void> {}
        async execute(inputs: NodeInput, context: NodeContext): Promise<NodeExecutionResult> {
          return { outputs: {} };
        }
      }

      registry.registerNode('minimal', MinimalNode);
      const catalog = registry.getNodeCatalog();
      
      const minimalNode = catalog.nodes.find(n => n.type === 'minimal');
      expect(minimalNode).toBeDefined();
      expect(minimalNode?.inputs).toBe(0);
      expect(minimalNode?.outputs).toBe(0);
    });
  });
});