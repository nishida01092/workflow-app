#!/usr/bin/env node

import { exec } from 'child_process';
import { promisify } from 'util';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const execAsync = promisify(exec);

async function generateTypes() {
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = dirname(__filename);

  const inputPath = join(
    __dirname,
    '../../../../api/tsp-output/@typespec/openapi3/src/generated/openapi/openapi.yaml',
  );
  const outputPath = join(__dirname, './types.ts');

  try {
    console.log('Generating TypeScript types from OpenAPI schema...');
    const { stdout, stderr } = await execAsync(
      `npx openapi-typescript "${inputPath}" -o "${outputPath}"`,
    );

    if (stderr) {
      console.error('Error:', stderr);
    }

    if (stdout) {
      console.log(stdout);
    }

    console.log('✅ Types generated successfully!');
  } catch (error) {
    console.error('Failed to generate types:', error);
    process.exit(1);
  }
}

generateTypes();
