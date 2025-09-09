import { getDatabase } from './db';
import type { IWorkflowRepository } from './interfaces/workflow.repository';
import type { Workflow, CreateWorkflowDto, UpdateWorkflowDto } from '../entity/workflow';

export class WorkflowRepository implements IWorkflowRepository {
  private get db() {
    const database = getDatabase();
    if (!database) {
      throw new Error('Database not initialized');
    }
    return database;
  }

  async findById(id: string): Promise<Workflow | null> {
    const result = await this.db`
      SELECT * FROM workflows WHERE id = ${id} LIMIT 1
    `;

    if (!result[0]) return null;

    return this.mapToEntity(result[0]);
  }

  async findAll(): Promise<Workflow[]> {
    const results = await this.db`
      SELECT * FROM workflows ORDER BY created_at
    `;

    return results.map((row: any) => this.mapToEntity(row));
  }

  async findByStatus(status: 'draft' | 'active' | 'inactive'): Promise<Workflow[]> {
    const results = await this.db`
      SELECT * FROM workflows 
      WHERE status = ${status}
      ORDER BY created_at
    `;

    return results.map((row: any) => this.mapToEntity(row));
  }

  async create(workflow: CreateWorkflowDto): Promise<Workflow> {
    const now = new Date();
    const result = await this.db`
      INSERT INTO workflows (
        name, description, status, nodes, edges, config, webhook_secret, created_at, updated_at
      ) VALUES (
        ${workflow.name},
        ${workflow.description || null},
        ${workflow.status || 'draft'},
        ${JSON.stringify(workflow.nodes)},
        ${JSON.stringify(workflow.edges)},
        ${JSON.stringify(workflow.config || {})},
        ${workflow.webhookSecret || null},
        ${now},
        ${now}
      )
      RETURNING *
    `;

    return this.mapToEntity(result[0]);
  }

  async update(id: string, workflow: UpdateWorkflowDto): Promise<Workflow> {
    const setClauses: string[] = [];
    const values: any[] = [];
    let paramIndex = 2;

    if (workflow.name !== undefined) {
      setClauses.push(`name = $${paramIndex++}`);
      values.push(workflow.name);
    }
    if (workflow.description !== undefined) {
      setClauses.push(`description = $${paramIndex++}`);
      values.push(workflow.description);
    }
    if (workflow.status !== undefined) {
      setClauses.push(`status = $${paramIndex++}`);
      values.push(workflow.status);
    }
    if (workflow.nodes !== undefined) {
      setClauses.push(`nodes = $${paramIndex++}::jsonb`);
      values.push(JSON.stringify(workflow.nodes));
    }
    if (workflow.edges !== undefined) {
      setClauses.push(`edges = $${paramIndex++}::jsonb`);
      values.push(JSON.stringify(workflow.edges));
    }
    if (workflow.config !== undefined) {
      setClauses.push(`config = $${paramIndex++}::jsonb`);
      values.push(JSON.stringify(workflow.config));
    }
    if (workflow.webhookSecret !== undefined) {
      setClauses.push(`webhook_secret = $${paramIndex++}`);
      values.push(workflow.webhookSecret);
    }

    setClauses.push(`updated_at = $${paramIndex++}`);
    values.push(new Date());

    const query = `
      UPDATE workflows 
      SET ${setClauses.join(', ')}
      WHERE id = $1
      RETURNING *
    `;

    const result = await this.db.unsafe(query, [id, ...values]);

    if (result.length === 0) {
      throw new Error(`Workflow with id ${id} not found`);
    }

    return this.mapToEntity(result[0]);
  }

  async delete(id: string): Promise<void> {
    await this.db`
      DELETE FROM workflows WHERE id = ${id}
    `;
  }

  async exists(id: string): Promise<boolean> {
    const result = await this.db`
      SELECT id FROM workflows WHERE id = ${id} LIMIT 1
    `;

    return result.length > 0;
  }

  private mapToEntity(row: any): Workflow {
    return {
      id: row.id,
      name: row.name,
      description: row.description,
      status: row.status,
      nodes: typeof row.nodes === 'string' ? JSON.parse(row.nodes) : row.nodes,
      edges: typeof row.edges === 'string' ? JSON.parse(row.edges) : row.edges,
      config: typeof row.config === 'string' ? JSON.parse(row.config) : row.config,
      webhookSecret: row.webhook_secret || row.webhookSecret,
      createdAt: row.created_at || row.createdAt,
      updatedAt: row.updated_at || row.updatedAt,
    };
  }
}
