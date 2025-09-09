import type { IWorkflowExecutionUseCase } from './interfaces/workflow-execution.usecase';
import type { IExecutionRepository } from '../repository/interfaces/execution.repository';
import type { IWorkflowRepository } from '../repository/interfaces/workflow.repository';
import type { ILogRepository } from '../repository/interfaces/log.repository';
import type { IPubSubService } from '../services/interfaces/pubsub.service';
import type { ExecutionStep } from '../entity/execution';
import { logger } from '../utils/logger';

export class WorkflowExecutionUseCase implements IWorkflowExecutionUseCase {
  constructor(
    private executionRepository: IExecutionRepository,
    private workflowRepository: IWorkflowRepository,
    private logRepository: ILogRepository,
    private pubsubService: IPubSubService,
  ) {}

  async handleStepCompletion(executionId: string, stepId: string, output: unknown): Promise<void> {
    logger.info('Handling step completion', { executionId, stepId });

    // Update step status
    const step = await this.executionRepository.updateStep(stepId, {
      status: 'completed',
      output: output as Record<string, any>,
      completedAt: new Date(),
    });

    // Log completion
    await this.logRepository.create({
      executionId,
      level: 'info',
      message: `Step completed: ${step.nodeId}`,
    });

    // Process next nodes
    await this.processNextNodes(executionId, step.nodeId, output);

    // Check if all steps are complete
    await this.checkExecutionCompletion(executionId);
  }

  async handleStepFailure(executionId: string, stepId: string, error: string): Promise<void> {
    logger.error('Handling step failure', { executionId, stepId, error });

    // Update step status
    await this.executionRepository.updateStep(stepId, {
      status: 'failed',
      error,
      completedAt: new Date(),
    });

    // Log failure
    await this.logRepository.create({
      executionId,
      level: 'error',
      message: `Step failed: ${error}`,
    });

    // Mark execution as failed
    await this.executionRepository.update(executionId, {
      status: 'failed',
      completedAt: new Date(),
    });
  }

  async processNextNodes(
    executionId: string,
    completedNodeId: string,
    _output: unknown,
  ): Promise<ExecutionStep[]> {
    // Get the workflow
    const execution = await this.executionRepository.findById(executionId);
    if (!execution) {
      throw new Error(`Execution ${executionId} not found`);
    }

    const workflow = await this.workflowRepository.findById(execution.workflowId);
    if (!workflow) {
      throw new Error(`Workflow ${execution.workflowId} not found`);
    }

    // Find edges from the completed node
    const outgoingEdges = workflow.edges.filter((edge) => edge.source === completedNodeId);
    const nextSteps: ExecutionStep[] = [];

    for (const edge of outgoingEdges) {
      const nextNode = workflow.nodes.find((node) => node.id === edge.target);
      if (!nextNode) {
        logger.error(`Node ${edge.target} not found in workflow`);
        continue;
      }

      // Check if all incoming edges for this node have completed steps
      const incomingEdges = workflow.edges.filter((e) => e.target === nextNode.id);
      const requiredSteps = await Promise.all(
        incomingEdges.map(async (e) => {
          const steps = await this.executionRepository.findStepsByExecutionId(executionId);
          return steps.find((s) => s.nodeId === e.source && s.status === 'completed');
        }),
      );

      // If all required steps are complete, queue this node
      if (requiredSteps.every((s) => s !== undefined)) {
        // Collect inputs from all incoming nodes
        const inputs = await this.collectNodeInputs(executionId, nextNode.id, workflow.edges);

        // Create step
        const step = await this.executionRepository.createStep({
          executionId,
          nodeId: nextNode.id,
          input: inputs as Record<string, any>,
          status: 'queued',
        });

        // Queue job based on node type
        if (nextNode.type === 'webhook-output') {
          await this.pubsubService.addJob('webhook-delivery', 'deliver-webhook', {
            executionId,
            stepId: step.id,
            nodeId: nextNode.id,
            webhookUrl: nextNode.data['url'] as string,
            headers: (nextNode.data['headers'] as Record<string, string>) || {},
            payload: inputs as Record<string, unknown>,
          });
        } else if (nextNode.type === 'googleDriveInput' || nextNode.type === 'googleDriveOutput') {
          // Google Drive I/O nodes need special handling for credentials
          await this.pubsubService.addJob('workflow-processing', 'process-workflow-node', {
            executionId,
            stepId: step.id,
            nodeId: nextNode.id,
            nodeType: nextNode.type,
            config: nextNode.data,
            input: inputs as {
              imageUrl?: string;
              imageBuffer?: Buffer;
              data?: any;
              metadata?: Record<string, unknown>;
            },
            userId: execution.userId, // Pass user ID for credential management
          });
        } else {
          // All other nodes use the general workflow processing
          await this.pubsubService.addJob('workflow-processing', 'process-workflow-node', {
            executionId,
            stepId: step.id,
            nodeId: nextNode.id,
            nodeType: nextNode.type,
            config: nextNode.data,
            input: inputs as {
              imageUrl?: string;
              imageBuffer?: Buffer;
              data?: any;
              metadata?: Record<string, unknown>;
            },
            userId: execution.userId,
          });
        }

        nextSteps.push(step);
      }
    }

    return nextSteps;
  }

  private async collectNodeInputs(
    executionId: string,
    nodeId: string,
    edges: { source: string; target: string }[],
  ): Promise<unknown> {
    const incomingEdges = edges.filter((e) => e.target === nodeId);
    const steps = await this.executionRepository.findStepsByExecutionId(executionId);

    // If single input, return it directly
    if (incomingEdges.length === 1) {
      const sourceStep = steps.find((s) => s.nodeId === incomingEdges[0]!.source);
      return sourceStep?.output || {};
    }

    // Multiple inputs - combine them
    const inputs: Record<string, unknown> = {};
    for (const edge of incomingEdges) {
      const sourceStep = steps.find((s) => s.nodeId === edge.source);
      if (sourceStep && sourceStep.output) {
        inputs[edge.source] = sourceStep.output;
      }
    }

    return inputs;
  }

  private async checkExecutionCompletion(executionId: string): Promise<void> {
    const steps = await this.executionRepository.findStepsByExecutionId(executionId);

    const hasFailedSteps = steps.some((s) => s.status === 'failed');
    const hasQueuedOrProcessingSteps = steps.some(
      (s) => s.status === 'queued' || s.status === 'processing',
    );

    if (hasFailedSteps && !hasQueuedOrProcessingSteps) {
      // Execution failed
      await this.executionRepository.update(executionId, {
        status: 'failed',
        completedAt: new Date(),
      });

      await this.logRepository.create({
        executionId,
        level: 'error',
        message: 'Workflow execution failed',
      });
    } else if (!hasQueuedOrProcessingSteps && steps.every((s) => s.status === 'completed')) {
      // All steps completed successfully
      await this.executionRepository.update(executionId, {
        status: 'completed',
        completedAt: new Date(),
      });

      await this.logRepository.create({
        executionId,
        level: 'info',
        message: 'Workflow execution completed successfully',
      });
    }
  }
}
