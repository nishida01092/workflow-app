import type { FC } from 'react';
import type { NodeProps } from '@xyflow/react';
import type { DynamicNodeMetadata } from '@workflow-app/node-core';
import { GenericNode, type GenericNodeData } from '../components/workflow-editor/GenericNode';

/**
 * ノードUI登録システム
 * メタデータからノードを登録し、UIを自動生成
 */
export class NodeUIRegistry {
  private static instance: NodeUIRegistry;
  private nodes: Map<string, DynamicNodeMetadata> = new Map();
  private nodeComponents: Map<string, FC<NodeProps>> = new Map();

  private constructor() {}

  static getInstance(): NodeUIRegistry {
    if (!NodeUIRegistry.instance) {
      NodeUIRegistry.instance = new NodeUIRegistry();
    }
    return NodeUIRegistry.instance;
  }

  /**
   * ノードをメタデータから登録
   * UIコンポーネントは自動的に生成される
   */
  registerNode(metadata: DynamicNodeMetadata): void {
    console.log(`Registering node ${metadata.id}:`, metadata);
    console.log(`Has actions? ${!!metadata.actions}, Actions count: ${metadata.actions?.length || 0}`);
    this.nodes.set(metadata.id, metadata);
    
    // GenericNodeを使用してUIコンポーネントを生成
    const NodeComponent: FC<NodeProps> = (props) => {
      // メタデータを含むデータを作成
      const enhancedData: GenericNodeData = {
        ...(props.data as any),
        metadata,
        parameters: (props.data as any)?.parameters || {},
      };
      
      return <GenericNode {...props} data={enhancedData} isConnectable={props.isConnectable} />;
    };
    
    this.nodeComponents.set(metadata.id, NodeComponent);
  }

  /**
   * 複数のノードを一括登録
   */
  registerNodes(metadataList: DynamicNodeMetadata[]): void {
    metadataList.forEach(metadata => this.registerNode(metadata));
  }

  /**
   * ノードメタデータを取得
   */
  getNodeMetadata(nodeId: string): DynamicNodeMetadata | undefined {
    const metadata = this.nodes.get(nodeId);
    console.log(`Getting metadata for ${nodeId}:`, metadata);
    console.log(`Has actions? ${!!metadata?.actions}, Actions count: ${metadata?.actions?.length || 0}`);
    return metadata;
  }

  /**
   * ノードUIコンポーネントを取得
   */
  getNodeComponent(nodeId: string): FC<NodeProps> | undefined {
    return this.nodeComponents.get(nodeId);
  }

  /**
   * すべてのノードメタデータを取得
   */
  getAllNodes(): DynamicNodeMetadata[] {
    return Array.from(this.nodes.values());
  }

  /**
   * カテゴリ別にノードを取得
   */
  getNodesByCategory(): Map<string, DynamicNodeMetadata[]> {
    const categorized = new Map<string, DynamicNodeMetadata[]>();
    
    this.nodes.forEach(node => {
      const category = node.category;
      if (!categorized.has(category)) {
        categorized.set(category, []);
      }
      categorized.get(category)!.push(node);
    });
    
    return categorized;
  }

  /**
   * React Flow用のノードタイプマップを取得
   */
  getNodeTypes(): Record<string, FC<NodeProps>> {
    const types: Record<string, FC<NodeProps>> = {};
    
    this.nodeComponents.forEach((component, id) => {
      types[id] = component;
    });
    
    return types;
  }

  /**
   * ノードをパレット用に変換
   */
  getNodeForPalette(nodeId: string): {
    type: string;
    label: string;
    icon: string;
    description: string;
    category: string;
    supportedModes?: string[];
  } | undefined {
    const metadata = this.nodes.get(nodeId);
    if (!metadata) return undefined;
    
    return {
      type: metadata.id,
      label: metadata.name,
      icon: metadata.icon || '📦',
      description: metadata.description,
      category: metadata.category,
      supportedModes: metadata.supportedModes,
    };
  }

  /**
   * すべてのノードをパレット用に取得
   */
  getAllNodesForPalette() {
    return Array.from(this.nodes.keys()).map(id => this.getNodeForPalette(id)).filter(Boolean);
  }
}

// シングルトンインスタンスをエクスポート
export const nodeUIRegistry = NodeUIRegistry.getInstance();