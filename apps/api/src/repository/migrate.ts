import fs from 'fs';
import path from 'path';
import { logger } from '../utils/logger';
import { getDatabase } from './db';

export async function runMigrations() {
  logger.info('Running database migrations...');

  try {
    const db = getDatabase();
    if (!db) {
      throw new Error('Database not initialized');
    }

    // Create migrations table if it doesn't exist
    await db`
      CREATE TABLE IF NOT EXISTS __migrations (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL UNIQUE,
        executed_at TIMESTAMP DEFAULT NOW()
      )
    `;

    // Get list of executed migrations
    const executedMigrations = await db`
      SELECT name FROM __migrations ORDER BY id
    `;
    const executedNames = new Set(executedMigrations.map((m: any) => m.name));

    // Get all migration files
    const migrationsDir = path.join(process.cwd(), 'src/repository/migrations');
    const files = fs
      .readdirSync(migrationsDir)
      .filter((f) => f.endsWith('.sql'))
      .sort();

    // Run pending migrations
    for (const file of files) {
      if (!executedNames.has(file)) {
        logger.info(`Running migration: ${file}`);

        const filePath = path.join(migrationsDir, file);
        const sql = fs.readFileSync(filePath, 'utf-8');

        // Split by statement-breakpoint and execute each statement
        const statements = sql.split('--> statement-breakpoint').filter((s) => s.trim());

        for (const statement of statements) {
          await db.unsafe(statement);
        }

        // Record migration as executed
        await db`
          INSERT INTO __migrations (name) VALUES (${file})
        `;

        logger.info(`Migration ${file} completed`);
      }
    }

    logger.info('Database migrations completed successfully');
  } catch (error) {
    logger.error('Failed to run database migrations', { error });
    throw error;
  }
}
