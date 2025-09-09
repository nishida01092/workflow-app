import type { Config } from '@react-router/dev/config';

export default {
  appDirectory: 'src',
  ssr: true, // Changed from false to true for SSR
  buildDirectory: 'build',
} satisfies Config;
