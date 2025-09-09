import { logger } from '../utils/logger';
import { runMigrations } from '../repository/migrate';

export async function runMigration() {
  try {
    logger.info('Starting database migration...');

    await runMigrations();

    logger.info('Migration completed successfully');
    process.exit(0);
  } catch (error) {
    logger.error('Migration failed:', error as any);
    process.exit(1);
  }
}
