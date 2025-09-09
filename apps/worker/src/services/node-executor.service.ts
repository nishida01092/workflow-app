import { NodeRegistry } from '@workflow-app/node-registry';
import type { NodeContext, NodeExecutionResult, NodeInput } from '@workflow-app/node-core';
import { logger } from './logger';

export interface INodeExecutorService {
  executeNode(
    nodeType: string,
    inputs: NodeInput,
    context: NodeContext,
  ): Promise<NodeExecutionResult>;
  getAvailableNodes(): string[];
  getNodeMetadata(nodeType: string): any;
}

export class NodeExecutorService implements INodeExecutorService {
  private registry: NodeRegistry;

  constructor() {
    this.registry = NodeRegistry.getInstance();
  }

  async executeNode(
    nodeType: string,
    inputs: NodeInput,
    context: NodeContext,
  ): Promise<NodeExecutionResult> {
    logger.info('Executing node', { nodeType, workflowId: context.workflowId });

    const nodeInstance = this.registry.createNodeInstance(nodeType);
    if (!nodeInstance) {
      throw new Error(`Unknown node type: ${nodeType}`);
    }

    try {
      const result = await nodeInstance.execute(inputs, context);
      
      if (!result.error) {
        logger.info('Node executed successfully', {
          nodeType,
          workflowId: context.workflowId,
          outputCount: Object.keys(result.outputs).length,
        });
      } else {
        logger.error('Node execution failed', {
          nodeType,
          workflowId: context.workflowId,
          error: result.error.message,
        });
      }

      return result;
    } catch (error) {
      logger.error('Unexpected error during node execution', {
        nodeType,
        workflowId: context.workflowId,
        error: error instanceof Error ? error.message : String(error),
      });

      return {
        outputs: {},
        error: error instanceof Error ? error : new Error('Unknown error occurred'),
      };
    }
  }

  getAvailableNodes(): string[] {
    return this.registry.getAvailableNodeTypes();
  }

  getNodeMetadata(nodeType: string) {
    return this.registry.getNodeMetadata(nodeType);
  }
}