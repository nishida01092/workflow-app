import { Container } from './config/container';
import { logger } from './services/logger';
import { env } from './config/env';

async function main() {
  logger.info('Starting workflow-app worker', {
    env: env.NODE_ENV,
    usePubSub: env.USE_PUBSUB,
    projectId: env.GCP_PROJECT_ID,
  });

  const container = Container.getInstance();

  try {
    // Initialize container and start workers
    await container.initialize();

    logger.info('Worker initialized successfully');

    // Setup graceful shutdown handlers
    const shutdown = async (signal: string) => {
      logger.info(`Received ${signal} signal, shutting down gracefully...`);

      try {
        await container.shutdown();
        logger.info('Worker shutdown completed');
        process.exit(0);
      } catch (error) {
        logger.error('Error during shutdown', {
          error: error instanceof Error ? error.message : 'Unknown error',
        });
        process.exit(1);
      }
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

    // Keep the process running
    process.on('uncaughtException', (error) => {
      logger.error('Uncaught exception', {
        error: error.message,
        stack: error.stack,
      });
      process.exit(1);
    });

    process.on('unhandledRejection', (reason, promise) => {
      logger.error('Unhandled rejection', {
        reason,
        promise,
      });
      process.exit(1);
    });
  } catch (error) {
    logger.error('Failed to start worker', {
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    process.exit(1);
  }
}

// Start the worker if this is the main module
if (require.main === module) {
  main().catch((error) => {
    logger.error('Fatal error', {
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    process.exit(1);
  });
}

export { main };
