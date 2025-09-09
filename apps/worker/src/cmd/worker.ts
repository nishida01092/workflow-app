#!/usr/bin/env node
import { program } from 'commander';
import { createServer } from 'http';
import { Container } from '../config/container';
import { logger } from '../services/logger';

program
  .name('workflow-app-worker')
  .description('workflow-app Worker Process - Clean Architecture')
  .version('0.3.0');

program
  .command('start')
  .description('Start worker process')
  .option('-c, --concurrency <number>', 'Number of concurrent jobs', '5')
  .option('-p, --port <number>', 'HTTP server port for health checks', '3200')
  .action(async (options) => {
    process.env['WORKER_CONCURRENCY'] = options.concurrency;

    logger.info('Starting worker with options', {
      concurrency: options.concurrency,
      port: options.port,
    });

    const container = Container.getInstance();

    try {
      await container.initialize();

      // Start HTTP server for Cloud Run health checks
      const server = createServer((req, res) => {
        if (req.url === '/health' && req.method === 'GET') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              status: 'healthy',
              service: 'worker',
              environment: process.env['ENVIRONMENT'] || 'development',
              timestamp: new Date().toISOString(),
            }),
          );
        } else if (req.url === '/startup' && req.method === 'GET') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(
            JSON.stringify({
              status: 'ready',
              service: 'worker',
              timestamp: new Date().toISOString(),
            }),
          );
        } else {
          res.writeHead(404, { 'Content-Type': 'text/plain' });
          res.end('Not Found');
        }
      });

      const port = parseInt(options.port, 10);
      server.listen(port, '0.0.0.0', () => {
        logger.info(`Worker HTTP server listening on port ${port} for health checks`);
      });

      logger.info('Worker started successfully');

      // Setup graceful shutdown
      const shutdown = async () => {
        logger.info('Shutting down worker...');
        server.close();
        await container.shutdown();
        process.exit(0);
      };

      process.on('SIGTERM', shutdown);
      process.on('SIGINT', shutdown);
    } catch (error) {
      logger.error('Failed to start worker', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      process.exit(1);
    }
  });

program
  .command('health')
  .description('Check worker health status')
  .action(async () => {
    try {
      Container.getInstance(); // Verify container can be instantiated
      // Quick health check
      logger.info('Worker health check', {
        status: 'healthy',
        env: process.env['NODE_ENV'],
      });
      process.exit(0);
    } catch (error) {
      logger.error('Worker health check failed', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      process.exit(1);
    }
  });

program.parse(process.argv);
