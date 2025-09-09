import type {
  IHealthUseCase,
  HealthCheckResult,
  ServiceHealth,
  VersionInfo,
} from './interfaces/health.usecase';
import { getDatabase } from '../repository/db';
import { logger } from '../utils/logger';

export class HealthUseCase implements IHealthUseCase {
  constructor() {}

  async checkHealth(): Promise<HealthCheckResult> {
    const services: Record<string, ServiceHealth> = {};
    let overallStatus: 'healthy' | 'degraded' | 'unhealthy' = 'healthy';

    // Check database
    try {
      const start = Date.now();
      const db = getDatabase();
      if (!db) {
        // In Cloud Run, database may still be initializing
        const isCloudRun = process.env['GCP_PROJECT_ID'] && process.env['K_SERVICE'];
        if (isCloudRun) {
          services['database'] = {
            status: 'down',
            error: 'Database initializing',
          };
          overallStatus = 'degraded'; // Use degraded instead of unhealthy during initialization
        } else {
          services['database'] = {
            status: 'down',
            error: 'Database not initialized',
          };
          overallStatus = 'unhealthy';
        }
      } else {
        // Simple health check query for PostgreSQL
        await db`SELECT 1 as health_check`;
        services['database'] = {
          status: 'up',
          latency: Date.now() - start,
        };
      }
    } catch (error) {
      services['database'] = {
        status: 'down',
        error: error instanceof Error ? error.message : 'Unknown error',
      };
      overallStatus = 'unhealthy';
      logger.error('Database health check failed', { error });
    }

    return {
      status: overallStatus,
      version: '1.0.0',
      timestamp: new Date().toISOString(),
      services,
    };
  }

  getVersion(): VersionInfo {
    return {
      version: '1.0.0',
      commit: process.env['GIT_COMMIT'] || 'unknown',
      buildTime: process.env['BUILD_TIME'] || new Date().toISOString(),
      environment: process.env['NODE_ENV'] || 'development',
    };
  }
}
