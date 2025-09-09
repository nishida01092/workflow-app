import type { BaseNode, BaseUnifiedNode, NodeMetadata, DynamicNodeMetadata } from '@workflow-app/node-core';

// Union type to support both BaseNode and BaseUnifiedNode
export type NodeInstance = BaseNode | BaseUnifiedNode;

export interface NodeDefinition {
  type: string;
  category: string;
  nodeClass: new () => NodeInstance;
  metadata: NodeMetadata | DynamicNodeMetadata;
}

export class NodeRegistry {
  private static instance: NodeRegistry;
  private nodes: Map<string, NodeDefinition> = new Map();

  private constructor() {
    this.registerDefaultNodes();
  }

  static getInstance(): NodeRegistry {
    if (!NodeRegistry.instance) {
      NodeRegistry.instance = new NodeRegistry();
    }
    return NodeRegistry.instance;
  }

  private registerDefaultNodes(): void {
    // Default nodes will be registered dynamically when available
  }

  registerNode(type: string, NodeClass: new () => NodeInstance): void {
    const instance = new NodeClass();
    const metadata = instance.getMetadata();
    
    this.nodes.set(type, {
      type,
      category: metadata.category,
      nodeClass: NodeClass,
      metadata,
    });
  }


  getNode(type: string): NodeDefinition | undefined {
    return this.nodes.get(type);
  }

  createNodeInstance(type: string): NodeInstance | undefined {
    const definition = this.nodes.get(type);
    if (!definition) {
      return undefined;
    }
    return new definition.nodeClass();
  }

  getAllNodes(): NodeDefinition[] {
    return Array.from(this.nodes.values());
  }

  getNodesByCategory(category: string): NodeDefinition[] {
    return Array.from(this.nodes.values()).filter(
      (node) => node.metadata.category === category
    );
  }

  getNodeMetadata(type: string): NodeMetadata | DynamicNodeMetadata | undefined {
    const definition = this.nodes.get(type);
    return definition?.metadata;
  }

  getAvailableNodeTypes(): string[] {
    return Array.from(this.nodes.keys());
  }

  // For frontend - get node definitions in a format suitable for UI
  getNodeCatalog(): {
    categories: string[];
    nodes: Array<{
      type: string;
      name: string;
      description: string;
      category: string;
      inputs: number;
      outputs: number;
    }>;
  } {
    const categories = new Set<string>();
    const nodes = this.getAllNodes().map((def) => {
      categories.add(def.metadata.category);
      
      const baseNode: any = {
        type: def.type,
        name: def.metadata.name,
        description: def.metadata.description,
        category: def.metadata.category,
      };
      
      // Handle inputs/outputs based on metadata type
      const metadata = def.metadata as any;
      if ('inputs' in metadata) {
        // NodeMetadata has direct inputs/outputs
        baseNode.inputs = metadata.inputs ? metadata.inputs.length : 0;
        baseNode.outputs = metadata.outputs ? metadata.outputs.length : 0;
      } else if ('portConfigurations' in metadata && metadata.defaultMode) {
        // DynamicNodeMetadata has portConfigurations per mode
        const portConfig = metadata.portConfigurations[metadata.defaultMode];
        baseNode.inputs = portConfig?.inputs ? portConfig.inputs.length : 0;
        baseNode.outputs = portConfig?.outputs ? portConfig.outputs.length : 0;
      } else {
        baseNode.inputs = 0;
        baseNode.outputs = 0;
      }

      return baseNode;
    });

    return {
      categories: Array.from(categories),
      nodes,
    };
  }
}