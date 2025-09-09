import { getDatabase } from './db';
import type { IExecutionRepository } from './interfaces/execution.repository';
import type {
  Execution,
  ExecutionStep,
  CreateExecutionDto,
  UpdateExecutionDto,
  CreateExecutionStepDto,
  UpdateExecutionStepDto,
  ExecutionStatus,
} from '../entity/execution';

export class ExecutionRepository implements IExecutionRepository {
  private get db() {
    const database = getDatabase();
    if (!database) {
      throw new Error('Database not initialized');
    }
    return database;
  }

  async findById(id: string): Promise<Execution | null> {
    const result = await this.db`
      SELECT * FROM executions WHERE id = ${id} LIMIT 1
    `;

    if (!result[0]) return null;

    return this.mapToEntity(result[0]);
  }

  async findByWorkflowId(workflowId: string): Promise<Execution[]> {
    const results = await this.db`
      SELECT * FROM executions 
      WHERE workflow_id = ${workflowId}
      ORDER BY started_at
    `;

    return results.map((row: any) => this.mapToEntity(row));
  }

  async findByStatus(status: ExecutionStatus): Promise<Execution[]> {
    const results = await this.db`
      SELECT * FROM executions 
      WHERE status = ${status}
      ORDER BY started_at
    `;

    return results.map((row: any) => this.mapToEntity(row));
  }

  async create(execution: CreateExecutionDto): Promise<Execution> {
    const now = new Date();
    const result = await this.db`
      INSERT INTO executions (
        workflow_id, status, trigger, started_at
      ) VALUES (
        ${execution.workflowId},
        ${execution.status || 'processing'},
        ${JSON.stringify(execution.trigger)},
        ${now}
      )
      RETURNING *
    `;

    return this.mapToEntity(result[0]);
  }

  async update(id: string, updates: UpdateExecutionDto): Promise<Execution> {
    const entries = Object.entries(updates).filter(([_, value]) => value !== undefined);

    if (entries.length === 0) {
      const existing = await this.findById(id);
      if (!existing) {
        throw new Error(`Execution with id ${id} not found`);
      }
      return existing;
    }

    const setClauses = entries
      .map(([key], index) => {
        const columnName = key.replace(/([A-Z])/g, '_$1').toLowerCase();
        return `${columnName} = $${index + 2}`;
      })
      .join(', ');

    const values = entries.map(([_, value]) => value);
    const query = `
      UPDATE executions 
      SET ${setClauses}, updated_at = NOW()
      WHERE id = $1
      RETURNING *
    `;

    const result = await this.db.unsafe(query, [id, ...values]);

    if (result.length === 0) {
      throw new Error(`Execution with id ${id} not found`);
    }

    return this.mapToEntity(result[0]);
  }

  async delete(id: string): Promise<void> {
    await this.db`
      DELETE FROM executions WHERE id = ${id}
    `;
  }

  async createStep(step: CreateExecutionStepDto): Promise<ExecutionStep> {
    const result = await this.db`
      INSERT INTO execution_steps (
        execution_id, node_id, input, status, started_at
      ) VALUES (
        ${step.executionId},
        ${step.nodeId},
        ${JSON.stringify(step.input)},
        ${step.status || 'processing'},
        ${new Date()}
      )
      RETURNING *
    `;

    return this.mapStepToEntity(result[0]);
  }

  async updateStep(id: string, updates: UpdateExecutionStepDto): Promise<ExecutionStep> {
    const results = await this.db`
      UPDATE execution_steps
      SET 
        status = COALESCE(${updates.status || null}, status),
        output = COALESCE(${updates.output ? JSON.stringify(updates.output) : null}, output),
        error = COALESCE(${updates.error || null}, error),
        completed_at = COALESCE(${updates.completedAt || null}, completed_at),
        updated_at = NOW()
      WHERE id = ${id}
      RETURNING *
    `;

    if (!results[0]) {
      throw new Error(`Execution step with id ${id} not found`);
    }

    return this.mapStepToEntity(results[0]);
  }

  async findStepById(id: string): Promise<ExecutionStep | null> {
    const result = await this.db`
      SELECT * FROM execution_steps WHERE id = ${id} LIMIT 1
    `;

    if (!result[0]) return null;

    return this.mapStepToEntity(result[0]);
  }

  async findStepsByExecutionId(executionId: string): Promise<ExecutionStep[]> {
    const result = await this.db`
      SELECT * FROM execution_steps 
      WHERE execution_id = ${executionId}
      ORDER BY step_index
    `;

    return result.map((row: any) => this.mapStepToEntity(row));
  }

  async updateStepsBatch(
    executionId: string,
    updates: Array<{ id: string } & UpdateExecutionStepDto>,
  ): Promise<ExecutionStep[]> {
    const entries = updates
      .map((update) => {
        const { id, ...data } = update;
        const updateEntries = Object.entries(data).filter(([_, value]) => value !== undefined);

        if (updateEntries.length === 0) {
          return null;
        }

        const setClauses = updateEntries
          .map(([key]) => {
            const columnName = key.replace(/([A-Z])/g, '_$1').toLowerCase();
            return `${columnName} = EXCLUDED.${columnName}`;
          })
          .join(', ');

        return { id, ...data, setClauses };
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

    if (entries.length === 0) {
      return this.findStepsByExecutionId(executionId);
    }

    const values = entries.flatMap((entry) => [entry.id, ...Object.values(entry).slice(0, -1)]);
    const query = `
      UPDATE execution_steps AS e
      SET ${entries[0]?.setClauses}, updated_at = NOW()
      FROM (VALUES ${entries.map((_, i) => `($${i * entries.length + 1}, ...)`).join(', ')}) AS v(id, ...)
      WHERE e.id = v.id AND e.execution_id = $${entries.length * entries.length + 1}
      RETURNING e.*
    `;

    const result = await this.db.unsafe(query, [...values, executionId]);

    return result.map((row: any) => this.mapStepToEntity(row));
  }

  private mapToEntity(row: any): Execution {
    return {
      id: row.id,
      workflowId: row.workflow_id,
      status: row.status as ExecutionStatus,
      trigger: row.trigger,
      startedAt: row.started_at,
      completedAt: row.completed_at,
      error: row.error,
    };
  }

  private mapStepToEntity(row: any): ExecutionStep {
    return {
      id: row.id,
      executionId: row.execution_id,
      nodeId: row.node_id,
      status: row.status,
      input: row.input,
      output: row.output,
      error: row.error,
      startedAt: row.started_at,
      completedAt: row.completed_at,
    };
  }
}
