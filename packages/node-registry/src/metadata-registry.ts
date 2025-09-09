import type { DynamicNodeMetadata } from '@workflow-app/node-core';

/**
 * Metadata-only registry for frontend use
 * This doesn't instantiate actual node classes, just stores metadata
 */
export class MetadataRegistry {
  private static instance: MetadataRegistry;
  private metadata: Map<string, DynamicNodeMetadata> = new Map();

  private constructor() {}

  static getInstance(): MetadataRegistry {
    if (!MetadataRegistry.instance) {
      MetadataRegistry.instance = new MetadataRegistry();
    }
    return MetadataRegistry.instance;
  }

  registerMetadata(metadata: DynamicNodeMetadata): void {
    this.metadata.set(metadata.id, metadata);
  }

  getMetadata(id: string): DynamicNodeMetadata | undefined {
    return this.metadata.get(id);
  }

  getAllMetadata(): DynamicNodeMetadata[] {
    return Array.from(this.metadata.values());
  }

  getMetadataByCategory(): Map<string, DynamicNodeMetadata[]> {
    const categorized = new Map<string, DynamicNodeMetadata[]>();
    
    this.metadata.forEach(node => {
      const category = node.category;
      if (!categorized.has(category)) {
        categorized.set(category, []);
      }
      categorized.get(category)!.push(node);
    });
    
    return categorized;
  }

  // For React Flow node palette
  getNodePalette() {
    return Array.from(this.metadata.values()).map(meta => ({
      type: meta.id,
      label: meta.name,
      icon: meta.icon || '📦',
      description: meta.description,
      category: meta.category,
      supportedModes: meta.supportedModes,
      defaultMode: meta.defaultMode,
    }));
  }
}