import postgres from 'postgres';
import { Pool } from 'pg';
import { env } from '../config/env';
import { logger } from '../utils/logger';

let sql: ReturnType<typeof postgres> | null = null;
let pgPool: Pool | null = null;
let initPromise: Promise<void> | null = null;

// Wrapper to make pg Pool work like postgres.js
function createPostgresWrapper(pool: Pool): ReturnType<typeof postgres> {
  const wrapper = async (strings: TemplateStringsArray | string, ...values: any[]) => {
    let query: string;
    let params: any[] = [];

    if (typeof strings === 'string') {
      query = strings;
      params = values;
    } else {
      // Handle template literal
      query = strings[0] || '';
      for (let i = 0; i < values.length; i++) {
        query += `$${i + 1}${strings[i + 1] || ''}`;
      }
      params = values;
    }

    const result = await pool.query(query, params);
    return result.rows;
  };

  wrapper.unsafe = async (query: string, params?: any[]) => {
    const result = await pool.query(query, params);
    return result.rows;
  };

  wrapper.end = async () => {
    await pool.end();
  };

  return wrapper as any;
}

async function initializeDatabase() {
  if (sql || pgPool) return;

  if (
    !env.DATABASE_URL.startsWith('postgres://') &&
    !env.DATABASE_URL.startsWith('postgresql://')
  ) {
    throw new Error(
      'Invalid DATABASE_URL. Must be a PostgreSQL connection string starting with postgres:// or postgresql://',
    );
  }

  try {
    // Parse the connection URL to extract components
    const url = new URL(env.DATABASE_URL);

    // Check if we're in GCP environment (Cloud Run)
    const isCloudRun = env.GCP_PROJECT_ID && process.env['K_SERVICE'];

    if (isCloudRun) {
      // Use Unix socket connection for Cloud Run
      logger.info('Initializing Cloud SQL Unix socket connection for Cloud Run', {
        projectId: env.GCP_PROJECT_ID,
        kService: process.env['K_SERVICE'],
      });

      try {
        const environment = process.env['ENVIRONMENT'] || 'dev';
        const instanceConnectionName = `${env.GCP_PROJECT_ID}:asia-northeast1:workflow-app-${environment}-db`;
        const socketPath = `/cloudsql/${instanceConnectionName}`;

        logger.info('Connecting to Cloud SQL via Unix socket', {
          socketPath,
          user: url.username,
          database: url.pathname.slice(1),
        });

        // Create pg Pool with Unix socket connection
        pgPool = new Pool({
          host: socketPath, // Unix socket path
          user: url.username, // DATABASE_URLのユーザー名を使用
          password: url.password, // DATABASE_URLのパスワードを使用
          database: url.pathname.slice(1),
          max: 10,
          idleTimeoutMillis: 30000,
          connectionTimeoutMillis: 10000,
        });

        // Test connection
        await pgPool.query('SELECT 1');

        // Create wrapper for compatibility
        sql = createPostgresWrapper(pgPool);

        logger.info('PostgreSQL database connection established via Unix socket', {
          instance: instanceConnectionName,
          database: url.pathname.slice(1),
        });
      } catch (socketError) {
        logger.error('Unix socket connection failed', {
          error: socketError instanceof Error ? socketError.message : String(socketError),
          stack: socketError instanceof Error ? socketError.stack : undefined,
        });
        throw socketError;
      }
    } else {
      // Use direct connection for local development
      logger.info('Connecting to PostgreSQL directly', {
        host: url.hostname,
        database: url.pathname.slice(1),
        username: url.username,
      });

      // Configure connection options
      const connectionOptions = {
        max: 10,
        idle_timeout: 30,
        connect_timeout: 10,
        transform: {
          undefined: null,
        },
      };

      // Create connection
      sql = postgres(env.DATABASE_URL, connectionOptions);

      logger.info('PostgreSQL database connection established', {
        host: url.hostname,
        database: url.pathname.slice(1),
      });
    }
  } catch (error) {
    logger.error('Failed to establish database connection', {
      error: error instanceof Error ? error.message : String(error),
      databaseUrl: env.DATABASE_URL.replace(/:[^:@]+@/, ':***@'), // Mask password
    });
    throw error;
  }
}

export function getDatabase(): ReturnType<typeof postgres> | null {
  if (!sql) {
    const isCloudRun = env.GCP_PROJECT_ID && process.env['K_SERVICE'];

    if (isCloudRun) {
      // In Cloud Run, return null if not initialized yet
      // This allows health checks to report "initializing" status
      return null;
    } else {
      // For local dev, initialize synchronously
      const url = new URL(env.DATABASE_URL);
      sql = postgres(env.DATABASE_URL, {
        max: 10,
        idle_timeout: 30,
        connect_timeout: 10,
        transform: {
          undefined: null,
        },
      });
      logger.info('PostgreSQL database connection established (sync)', {
        host: url.hostname,
        database: url.pathname.slice(1),
      });
    }
  }
  return sql;
}

export async function initDatabase() {
  if (!initPromise) {
    initPromise = initializeDatabase();
  }
  await initPromise;
}

export async function closeDatabase() {
  if (sql) {
    await sql.end();
    sql = null;
    logger.info('PostgreSQL database connection closed');
  }

  if (pgPool) {
    await pgPool.end();
    pgPool = null;
    logger.info('PostgreSQL pool closed');
  }
}

process.on('SIGTERM', () => closeDatabase());
process.on('SIGINT', () => closeDatabase());

export { sql };
