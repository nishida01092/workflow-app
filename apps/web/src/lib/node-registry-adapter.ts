import { nodeUIRegistry } from './node-ui-registry';
import { MetadataRegistry, allNodeMetadata } from '@workflow-app/node-registry';
import type { DynamicNodeMetadata } from '@workflow-app/node-core';

/**
 * Initialize the UI registry with metadata from node packages
 * This bridges the gap between backend node definitions and frontend UI
 */
export function initializeNodeRegistry(): void {
  // Initialize metadata registry
  const metadataRegistry = MetadataRegistry.getInstance();
  
  // Register all node metadata
  allNodeMetadata.forEach(metadata => {
    metadataRegistry.registerMetadata(metadata);
    // Also register in UI registry for React Flow
    nodeUIRegistry.registerNode(metadata);
  });
  
  console.log('Initialized node registry with metadata from packages:', {
    totalNodes: allNodeMetadata.length,
    nodes: allNodeMetadata.map(m => m.id),
    categories: [...new Set(allNodeMetadata.map(m => m.category))],
  });
}

/**
 * Get metadata for a specific node
 */
export function getNodeMetadata(nodeId: string): DynamicNodeMetadata | undefined {
  const registry = MetadataRegistry.getInstance();
  return registry.getMetadata(nodeId);
}

/**
 * Get all available nodes for the palette
 */
export function getNodesForPalette() {
  const registry = MetadataRegistry.getInstance();
  return registry.getNodePalette();
}

/**
 * Get nodes grouped by category
 */
export function getNodesByCategory() {
  const registry = MetadataRegistry.getInstance();
  return registry.getMetadataByCategory();
}