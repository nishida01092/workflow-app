import { randomBytes } from 'node:crypto';
import type { IWorkflowUseCase } from './interfaces/workflow.usecase';
import type { IWorkflowRepository } from '../repository/interfaces/workflow.repository';
import type { IExecutionRepository } from '../repository/interfaces/execution.repository';
import type { IPubSubService } from '../services/interfaces/pubsub.service';
import type { Workflow, CreateWorkflowDto, UpdateWorkflowDto } from '../entity/workflow';
import type { Execution, CreateExecutionDto } from '../entity/execution';

export class WorkflowUseCase implements IWorkflowUseCase {
  constructor(
    private workflowRepository: IWorkflowRepository,
    private executionRepository: IExecutionRepository,
    private pubsubService: IPubSubService,
  ) {}

  async createWorkflow(data: CreateWorkflowDto): Promise<Workflow> {
    // Skip validation for empty workflows (draft mode)
    if (data.nodes && data.nodes.length > 0) {
      // Validate workflow nodes and edges only if nodes exist
      this.validateWorkflow(data);
    }

    // Set default status to draft if not provided
    const workflowData = {
      ...data,
      status: data.status || 'draft',
    };

    return this.workflowRepository.create(workflowData);
  }

  async getWorkflow(id: string): Promise<Workflow> {
    const workflow = await this.workflowRepository.findById(id);
    if (!workflow) {
      throw new Error(`Workflow with id ${id} not found`);
    }
    return workflow;
  }

  async listWorkflows(status?: 'draft' | 'active' | 'inactive'): Promise<Workflow[]> {
    if (status) {
      return this.workflowRepository.findByStatus(status);
    }
    return this.workflowRepository.findAll();
  }

  async updateWorkflow(id: string, data: UpdateWorkflowDto): Promise<Workflow> {
    const exists = await this.workflowRepository.exists(id);
    if (!exists) {
      throw new Error(`Workflow with id ${id} not found`);
    }

    // Validate workflow if nodes or edges are being updated and workflow has nodes
    if (data.nodes || data.edges) {
      const workflow = await this.workflowRepository.findById(id);
      if (!workflow) {
        throw new Error(`Workflow with id ${id} not found`);
      }

      const updateData = {
        ...workflow,
        ...data,
        nodes: data.nodes || workflow.nodes,
        edges: data.edges || workflow.edges,
      };

      // Only validate if there are nodes (allow empty workflows in draft mode)
      if (updateData.nodes && updateData.nodes.length > 0) {
        this.validateWorkflow(updateData);
      }
    }

    return this.workflowRepository.update(id, data);
  }

  async deleteWorkflow(id: string): Promise<void> {
    const exists = await this.workflowRepository.exists(id);
    if (!exists) {
      throw new Error(`Workflow with id ${id} not found`);
    }

    return this.workflowRepository.delete(id);
  }

  async executeWorkflow(id: string, trigger?: CreateExecutionDto['trigger']): Promise<Execution> {
    const workflow = await this.getWorkflow(id);

    if (workflow.status !== 'active') {
      throw new Error(`Workflow ${id} is not active`);
    }

    // Validate workflow has nodes before execution
    if (!workflow.nodes || workflow.nodes.length === 0) {
      throw new Error('Cannot execute empty workflow');
    }

    const executionTrigger = trigger || {
      type: 'manual',
      data: {},
    };

    // Create execution record
    const execution = await this.executionRepository.create({
      workflowId: id,
      trigger: executionTrigger,
      status: 'queued',
    });

    // Queue the first nodes (nodes without incoming edges)
    const startNodes = this.findStartNodes(workflow);

    for (const node of startNodes) {
      const step = await this.executionRepository.createStep({
        executionId: execution.id,
        nodeId: node.id,
        input: executionTrigger.data || {},
        status: 'queued',
      });

      // Determine the appropriate queue based on node type
      const queueName = this.getQueueForNodeType(node.type);
      
      // Add job to queue based on node type
      await this.pubsubService.addJob(queueName, 'process-workflow-node', {
        executionId: execution.id,
        stepId: step.id,
        nodeId: node.id,
        nodeType: node.type,
        config: node.data,
        input: {
          metadata: executionTrigger.data,
        },
        userId: execution.userId,
      });
    }

    // Update execution status to processing
    await this.executionRepository.update(execution.id, {
      status: 'processing',
    });

    return {
      ...execution,
      status: 'processing',
    };
  }

  async generateWebhookSecret(workflowId: string): Promise<Workflow> {
    const exists = await this.workflowRepository.exists(workflowId);
    if (!exists) {
      throw new Error(`Workflow with id ${workflowId} not found`);
    }

    const webhookSecret = randomBytes(32).toString('hex');

    return this.workflowRepository.update(workflowId, {
      webhookSecret,
    });
  }

  private validateWorkflow(data: CreateWorkflowDto | Workflow): void {
    if (!data.nodes || data.nodes.length === 0) {
      throw new Error('Workflow must have at least one node');
    }

    // Validate all edge references exist
    const nodeIds = new Set(data.nodes.map((n) => n.id));

    for (const edge of data.edges) {
      if (!nodeIds.has(edge.source)) {
        throw new Error(`Edge references non-existent source node: ${edge.source}`);
      }
      if (!nodeIds.has(edge.target)) {
        throw new Error(`Edge references non-existent target node: ${edge.target}`);
      }
    }

    // Check for cycles
    if (this.hasCycles(data)) {
      throw new Error('Workflow contains cycles');
    }
  }

  private findStartNodes(workflow: Workflow): Workflow['nodes'] {
    const nodesWithIncomingEdges = new Set(workflow.edges.map((e) => e.target));
    return workflow.nodes.filter((node) => !nodesWithIncomingEdges.has(node.id));
  }

  private getQueueForNodeType(nodeType: string): string {
    // Map node types to appropriate queues
    switch (nodeType) {
      case 'webhook-output':
        return 'webhook-delivery';
      case 'googleDriveInput':
      case 'googleDriveOutput':
      case 'image-input':
      case 'image-output':
      case 'resize':
      case 'crop':
      case 'rotate':
      case 'format':
      case 'quality':
      case 'filter':
      case 'blur':
      case 'sharpen':
      case 'metadata':
      case 'composite':
        return 'workflow-processing';
      default:
        // Default to workflow-processing for any other node types
        return 'workflow-processing';
    }
  }

  private hasCycles(data: CreateWorkflowDto | Workflow): boolean {
    const adjacencyList = new Map<string, string[]>();

    // Build adjacency list
    for (const node of data.nodes) {
      adjacencyList.set(node.id, []);
    }

    for (const edge of data.edges) {
      adjacencyList.get(edge.source)?.push(edge.target);
    }

    // DFS to detect cycles
    const visited = new Set<string>();
    const recursionStack = new Set<string>();

    const hasCycleDFS = (nodeId: string): boolean => {
      visited.add(nodeId);
      recursionStack.add(nodeId);

      const neighbors = adjacencyList.get(nodeId) || [];
      for (const neighbor of neighbors) {
        if (!visited.has(neighbor)) {
          if (hasCycleDFS(neighbor)) {
            return true;
          }
        } else if (recursionStack.has(neighbor)) {
          return true;
        }
      }

      recursionStack.delete(nodeId);
      return false;
    };

    for (const node of data.nodes) {
      if (!visited.has(node.id)) {
        if (hasCycleDFS(node.id)) {
          return true;
        }
      }
    }

    return false;
  }
}
