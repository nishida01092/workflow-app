import type { IExecutionUseCase, ExecutionFilterParams } from './interfaces/execution.usecase';
import type { IExecutionRepository } from '../repository/interfaces/execution.repository';
import type { ILogRepository } from '../repository/interfaces/log.repository';
import type { IWorkflowRepository } from '../repository/interfaces/workflow.repository';
import type { IPubSubService } from '../services/interfaces/pubsub.service';
import type { Execution, ExecutionStep, ExecutionStatus } from '../entity/execution';
import type { ExecutionLog } from '../entity/log';

export class ExecutionUseCase implements IExecutionUseCase {
  constructor(
    private executionRepository: IExecutionRepository,
    private logRepository: ILogRepository,
    private workflowRepository: IWorkflowRepository,
    private pubsubService: IPubSubService,
  ) {}

  async listExecutions(params: ExecutionFilterParams): Promise<Execution[]> {
    let executions: Execution[] = [];

    if (params.workflowId) {
      executions = await this.executionRepository.findByWorkflowId(params.workflowId);
    } else if (params.status) {
      executions = await this.executionRepository.findByStatus(params.status);
    } else {
      // For now, we'll get all executions by getting from multiple statuses
      // In a real implementation, we'd add a findAll method to the repository
      const statuses: ExecutionStatus[] = [
        'queued',
        'processing',
        'completed',
        'failed',
        'cancelled',
      ];
      const results = await Promise.all(
        statuses.map((status) => this.executionRepository.findByStatus(status)),
      );
      executions = results.flat();
    }

    // Filter by date range if provided
    if (params.startDate || params.endDate) {
      executions = executions.filter((exec) => {
        if (params.startDate && exec.startedAt < params.startDate) return false;
        if (params.endDate && exec.startedAt > params.endDate) return false;
        return true;
      });
    }

    // Sort by startedAt descending
    executions.sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime());

    // Apply pagination
    const offset = params.offset || 0;
    const limit = params.limit || 50;

    return executions.slice(offset, offset + limit);
  }

  async getExecution(id: string): Promise<Execution> {
    const execution = await this.executionRepository.findById(id);
    if (!execution) {
      throw new Error(`Execution with id ${id} not found`);
    }
    return execution;
  }

  async getExecutionSteps(executionId: string): Promise<ExecutionStep[]> {
    const execution = await this.getExecution(executionId);
    return this.executionRepository.findStepsByExecutionId(execution.id);
  }

  async cancelExecution(id: string): Promise<Execution> {
    const execution = await this.getExecution(id);

    if (
      execution.status === 'completed' ||
      execution.status === 'failed' ||
      execution.status === 'cancelled'
    ) {
      throw new Error(`Cannot cancel execution in ${execution.status} state`);
    }

    // Update execution status
    const updated = await this.executionRepository.update(id, {
      status: 'cancelled',
      completedAt: new Date(),
    });

    // Cancel any queued or processing steps
    const steps = await this.executionRepository.findStepsByExecutionId(id);
    for (const step of steps) {
      if (step.status === 'queued' || step.status === 'processing') {
        await this.executionRepository.updateStep(step.id, {
          status: 'cancelled',
          completedAt: new Date(),
        });
      }
    }

    // Log cancellation
    await this.logRepository.create({
      executionId: id,
      level: 'info',
      message: 'Execution cancelled by user',
    });

    return updated;
  }

  async retryExecution(id: string): Promise<Execution> {
    const originalExecution = await this.getExecution(id);

    if (originalExecution.status !== 'failed' && originalExecution.status !== 'cancelled') {
      throw new Error(`Can only retry failed or cancelled executions`);
    }

    // Get the workflow
    const workflow = await this.workflowRepository.findById(originalExecution.workflowId);
    if (!workflow) {
      throw new Error(`Workflow ${originalExecution.workflowId} not found`);
    }

    if (workflow.status !== 'active') {
      throw new Error(`Workflow ${workflow.id} is not active`);
    }

    // Create new execution
    const newExecution = await this.executionRepository.create({
      workflowId: originalExecution.workflowId,
      trigger: {
        ...originalExecution.trigger,
        data: {
          ...originalExecution.trigger.data,
          retriedFrom: originalExecution.id,
        },
      },
      status: 'queued',
    });

    // Find start nodes (nodes without incoming edges)
    const nodesWithIncomingEdges = new Set(workflow.edges.map((e) => e.target));
    const startNodes = workflow.nodes.filter((node) => !nodesWithIncomingEdges.has(node.id));

    // Queue the first nodes
    for (const node of startNodes) {
      const step = await this.executionRepository.createStep({
        executionId: newExecution.id,
        nodeId: node.id,
        input: originalExecution.trigger.data || {},
        status: 'queued',
      });

      await this.pubsubService.addJob('image-processing', 'process-image', {
        executionId: newExecution.id,
        stepId: step.id,
        nodeId: node.id,
        nodeType: node.type,
        config: node.data,
        input: {
          metadata: originalExecution.trigger.data,
        },
      });
    }

    // Update execution status to processing
    await this.executionRepository.update(newExecution.id, {
      status: 'processing',
    });

    return {
      ...newExecution,
      status: 'processing',
    };
  }

  async getExecutionLogs(executionId: string, tail?: number): Promise<ExecutionLog[]> {
    const execution = await this.getExecution(executionId);
    let logs = await this.logRepository.findByExecutionId(execution.id);

    // If tail is specified, return only the last N logs
    if (tail && tail > 0) {
      logs = logs.slice(-tail);
    }

    return logs;
  }
}
