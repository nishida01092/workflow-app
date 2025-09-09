import { build } from 'esbuild';
import { existsSync, mkdirSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Ensure build directory exists
if (!existsSync('./build')) {
  mkdirSync('./build', { recursive: true });
}

// Build configuration
await build({
  entryPoints: ['./src/cmd/worker.ts'],
  bundle: true,
  outfile: './build/worker.mjs',
  platform: 'node',
  target: 'node22.16.0',
  format: 'esm',
  sourcemap: !(process.env.DISABLE_SOURCEMAP === 'true' || process.env.NODE_ENV === 'production'),
  banner: {
    js: 'import { createRequire as topLevelCreateRequire } from "module"; const require = topLevelCreateRequire(import.meta.url);',
  },
  logLevel: process.env.NODE_ENV === 'production' ? 'error' : 'warning',
  logLimit: 0,
  logOverride: {
    'ignored-bare-import': 'silent',
  },
  define: {
    'process.env.NODE_ENV': JSON.stringify(process.env.NODE_ENV || 'development'),
  },
  loader: {
    '.sql': 'text',
    '.yaml': 'text',
  },
  external: [
    'sharp',
    'better-sqlite3',
    'postgres',
    'axios',
    'commander',
    'zod',
    '@google-cloud/pubsub',
    'google-gax',
    'fsevents',
  ],
}).catch((error) => {
  console.error('esbuild build failed:', error);
  process.exit(1);
});
