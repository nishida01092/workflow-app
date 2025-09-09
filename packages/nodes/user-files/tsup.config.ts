import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['cjs', 'esm'],
  dts: false, // Temporarily disabled due to TypeScript path issue
  splitting: false,
  sourcemap: false,
  clean: true,
  target: 'node22',
});