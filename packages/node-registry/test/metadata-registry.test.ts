import { describe, it, expect, beforeEach } from 'vitest';
import { MetadataRegistry } from '../src/metadata-registry';
import type { DynamicNodeMetadata } from '@workflow-app/node-core';

describe('MetadataRegistry', () => {
  let registry: MetadataRegistry;

  const mockMetadata: DynamicNodeMetadata = {
    id: 'test-node',
    name: 'Test Node',
    description: 'A test node',
    version: '1.0.0',
    category: 'test-category',
    supportedModes: ['input', 'output'],
    defaultMode: 'input',
    portConfigurations: {
      input: {
        inputs: [
          { id: 'in1', name: 'Input 1', type: 'string', required: true },
        ],
        outputs: [
          { id: 'out1', name: 'Output 1', type: 'string' },
        ],
      },
      output: {
        inputs: [
          { id: 'in2', name: 'Input 2', type: 'buffer', required: true },
        ],
        outputs: [
          { id: 'out2', name: 'Output 2', type: 'object' },
        ],
      },
    },
    commonParameters: [],
  };

  const anotherMockMetadata: DynamicNodeMetadata = {
    id: 'another-node',
    name: 'Another Node',
    description: 'Another test node',
    version: '1.0.0',
    category: 'different-category',
    icon: '🔧',
    supportedModes: ['transform'],
    defaultMode: 'transform',
    portConfigurations: {
      transform: {
        inputs: [],
        outputs: [],
      },
    },
    commonParameters: [],
  };

  beforeEach(() => {
    // Clear singleton instance for each test
    (MetadataRegistry as any).instance = undefined;
    registry = MetadataRegistry.getInstance();
  });

  describe('singleton pattern', () => {
    it('should return the same instance', () => {
      const registry1 = MetadataRegistry.getInstance();
      const registry2 = MetadataRegistry.getInstance();
      expect(registry1).toBe(registry2);
    });
  });

  describe('metadata registration', () => {
    it('should register metadata', () => {
      registry.registerMetadata(mockMetadata);
      const retrieved = registry.getMetadata('test-node');
      
      expect(retrieved).toBeDefined();
      expect(retrieved).toEqual(mockMetadata);
    });

    it('should overwrite existing metadata with same id', () => {
      registry.registerMetadata(mockMetadata);
      
      const updatedMetadata = { ...mockMetadata, description: 'Updated description' };
      registry.registerMetadata(updatedMetadata);
      
      const retrieved = registry.getMetadata('test-node');
      expect(retrieved?.description).toBe('Updated description');
    });
  });

  describe('metadata retrieval', () => {
    beforeEach(() => {
      registry.registerMetadata(mockMetadata);
      registry.registerMetadata(anotherMockMetadata);
    });

    it('should get metadata by id', () => {
      const metadata = registry.getMetadata('test-node');
      expect(metadata).toEqual(mockMetadata);
    });

    it('should return undefined for non-existent id', () => {
      const metadata = registry.getMetadata('non-existent');
      expect(metadata).toBeUndefined();
    });

    it('should get all metadata', () => {
      const allMetadata = registry.getAllMetadata();
      
      expect(allMetadata).toHaveLength(2);
      expect(allMetadata).toContainEqual(mockMetadata);
      expect(allMetadata).toContainEqual(anotherMockMetadata);
    });

    it('should get metadata grouped by category', () => {
      const categorized = registry.getMetadataByCategory();
      
      expect(categorized.size).toBe(2);
      expect(categorized.has('test-category')).toBe(true);
      expect(categorized.has('different-category')).toBe(true);
      
      const testCategory = categorized.get('test-category');
      expect(testCategory).toHaveLength(1);
      expect(testCategory?.[0]).toEqual(mockMetadata);
      
      const differentCategory = categorized.get('different-category');
      expect(differentCategory).toHaveLength(1);
      expect(differentCategory?.[0]).toEqual(anotherMockMetadata);
    });
  });

  describe('node palette', () => {
    beforeEach(() => {
      registry.registerMetadata(mockMetadata);
      registry.registerMetadata(anotherMockMetadata);
    });

    it('should generate node palette for React Flow', () => {
      const palette = registry.getNodePalette();
      
      expect(palette).toHaveLength(2);
      
      const testNode = palette.find(n => n.type === 'test-node');
      expect(testNode).toBeDefined();
      expect(testNode).toEqual({
        type: 'test-node',
        label: 'Test Node',
        icon: '📦',  // Default icon
        description: 'A test node',
        category: 'test-category',
        supportedModes: ['input', 'output'],
        defaultMode: 'input',
      });
      
      const anotherNode = palette.find(n => n.type === 'another-node');
      expect(anotherNode).toBeDefined();
      expect(anotherNode).toEqual({
        type: 'another-node',
        label: 'Another Node',
        icon: '🔧',  // Custom icon
        description: 'Another test node',
        category: 'different-category',
        supportedModes: ['transform'],
        defaultMode: 'transform',
      });
    });
  });

  describe('with multiple nodes in same category', () => {
    it('should group multiple nodes in the same category', () => {
      const node1: DynamicNodeMetadata = {
        ...mockMetadata,
        id: 'node1',
        category: 'shared-category',
      };
      
      const node2: DynamicNodeMetadata = {
        ...mockMetadata,
        id: 'node2',
        category: 'shared-category',
      };
      
      const node3: DynamicNodeMetadata = {
        ...mockMetadata,
        id: 'node3',
        category: 'shared-category',
      };
      
      registry.registerMetadata(node1);
      registry.registerMetadata(node2);
      registry.registerMetadata(node3);
      
      const categorized = registry.getMetadataByCategory();
      const sharedCategory = categorized.get('shared-category');
      
      expect(sharedCategory).toHaveLength(3);
      expect(sharedCategory?.map(n => n.id)).toContain('node1');
      expect(sharedCategory?.map(n => n.id)).toContain('node2');
      expect(sharedCategory?.map(n => n.id)).toContain('node3');
    });
  });
});