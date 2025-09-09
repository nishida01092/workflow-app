import type { ICredentialRepository } from './interfaces/credential.repository';
import type { Credential, CreateCredentialInput, UpdateCredentialInput } from '../entity/credential';
import { db, sql } from '../config/db';
import { logger } from '../utils/logger';
import crypto from 'crypto';

export class CredentialRepository implements ICredentialRepository {
  async create(input: CreateCredentialInput): Promise<Credential> {
    const id = crypto.randomUUID();
    const now = new Date();

    const query = sql`
      INSERT INTO credentials (
        id, user_id, service, type, name, data, 
        is_active, created_at, updated_at, expires_at
      )
      VALUES (
        ${id}, ${input.userId}, ${input.service}, ${input.type}, 
        ${input.name}, ${JSON.stringify(input.data)}, 
        true, ${now}, ${now}, ${input.expiresAt || null}
      )
      RETURNING *
    `;

    const result = await db.query(query);
    const row = result.rows[0];

    if (!row) {
      throw new Error('Failed to create credential');
    }

    return this.mapRowToCredential(row);
  }

  async findById(id: string): Promise<Credential | null> {
    const query = sql`
      SELECT * FROM credentials WHERE id = ${id}
    `;

    const result = await db.query(query);
    const row = result.rows[0];

    if (!row) {
      return null;
    }

    return this.mapRowToCredential(row);
  }

  async findByUserId(userId: string): Promise<Credential[]> {
    const query = sql`
      SELECT * FROM credentials 
      WHERE user_id = ${userId}
      ORDER BY created_at DESC
    `;

    const result = await db.query(query);
    return result.rows.map((row: any) => this.mapRowToCredential(row));
  }

  async findByUserAndService(userId: string, service: string): Promise<Credential[]> {
    const query = sql`
      SELECT * FROM credentials 
      WHERE user_id = ${userId} AND service = ${service}
      ORDER BY is_active DESC, created_at DESC
    `;

    const result = await db.query(query);
    return result.rows.map((row: any) => this.mapRowToCredential(row));
  }

  async findActiveByUserAndService(userId: string, service: string): Promise<Credential | null> {
    const query = sql`
      SELECT * FROM credentials 
      WHERE user_id = ${userId} 
        AND service = ${service}
        AND is_active = true
        AND (expires_at IS NULL OR expires_at > NOW())
      ORDER BY created_at DESC
      LIMIT 1
    `;

    const result = await db.query(query);
    const row = result.rows[0];

    if (!row) {
      return null;
    }

    return this.mapRowToCredential(row);
  }

  async update(id: string, input: UpdateCredentialInput): Promise<Credential> {
    const updates: string[] = [];
    const values: any[] = [];
    let valueIndex = 1;

    if (input.name !== undefined) {
      updates.push(`name = $${valueIndex++}`);
      values.push(input.name);
    }

    if (input.data !== undefined) {
      const existingCredential = await this.findById(id);
      if (!existingCredential) {
        throw new Error('Credential not found');
      }
      const mergedData = { ...existingCredential.data, ...input.data };
      updates.push(`data = $${valueIndex++}`);
      values.push(JSON.stringify(mergedData));
    }

    if (input.isActive !== undefined) {
      updates.push(`is_active = $${valueIndex++}`);
      values.push(input.isActive);
    }

    if (input.expiresAt !== undefined) {
      updates.push(`expires_at = $${valueIndex++}`);
      values.push(input.expiresAt);
    }

    updates.push(`updated_at = $${valueIndex++}`);
    values.push(new Date());

    values.push(id);

    const query = `
      UPDATE credentials 
      SET ${updates.join(', ')}
      WHERE id = $${valueIndex}
      RETURNING *
    `;

    const result = await db.query(query, values);
    const row = result.rows[0];

    if (!row) {
      throw new Error('Failed to update credential');
    }

    return this.mapRowToCredential(row);
  }

  async delete(id: string): Promise<void> {
    const query = sql`
      DELETE FROM credentials WHERE id = ${id}
    `;

    await db.query(query);
  }

  async markAsUsed(id: string): Promise<void> {
    const query = sql`
      UPDATE credentials 
      SET last_used = NOW()
      WHERE id = ${id}
    `;

    await db.query(query);
  }

  async refreshToken(id: string, newTokenData: Partial<Credential['data']>): Promise<Credential> {
    const existingCredential = await this.findById(id);
    if (!existingCredential) {
      throw new Error('Credential not found');
    }

    const mergedData = { ...existingCredential.data, ...newTokenData };
    
    const query = sql`
      UPDATE credentials 
      SET 
        data = ${JSON.stringify(mergedData)},
        updated_at = NOW(),
        last_used = NOW()
      WHERE id = ${id}
      RETURNING *
    `;

    const result = await db.query(query);
    const row = result.rows[0];

    if (!row) {
      throw new Error('Failed to refresh token');
    }

    logger.info('Token refreshed', { credentialId: id });
    return this.mapRowToCredential(row);
  }

  private mapRowToCredential(row: any): Credential {
    return {
      id: row.id,
      userId: row.user_id,
      service: row.service,
      type: row.type,
      name: row.name,
      data: typeof row.data === 'string' ? JSON.parse(row.data) : row.data,
      isActive: row.is_active,
      lastUsed: row.last_used ? new Date(row.last_used) : undefined,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
      expiresAt: row.expires_at ? new Date(row.expires_at) : undefined,
    };
  }
}