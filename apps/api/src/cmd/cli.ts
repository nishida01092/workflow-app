import { Command } from 'commander';
import { startServer } from './server.js';
import { runMigration } from './migrate.js';
import { runHealthCheck } from './healthcheck.js';

const program = new Command();

program.name('workflow-app-api').description('workflow-app API CLI');

program
  .command('server')
  .description('Start the API server')
  .action(async () => {
    await startServer();
  });

program
  .command('migrate')
  .description('Run database migrations')
  .action(async () => {
    await runMigration();
  });

program
  .command('healthcheck')
  .description('Check API health status')
  .action(async () => {
    await runHealthCheck();
  });

// Parse command line arguments
program.parse(process.argv);

// Show help if no command provided
if (!process.argv.slice(2).length) {
  program.outputHelp();
}
