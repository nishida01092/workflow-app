import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),

  // Worker Configuration
  WORKER_CONCURRENCY: z.coerce.number().min(1).default(5),
  JOB_TIMEOUT_MS: z.coerce.number().min(1000).default(300000), // 5 minutes
  MAX_RETRIES: z.coerce.number().min(0).default(3),

  // Image Processing Configuration
  IMAGE_PROCESSING_TIMEOUT_MS: z.coerce.number().min(1000).default(30000),
  MAX_IMAGE_SIZE_MB: z.coerce.number().min(1).default(50),

  // API Communication
  API_URL: z.string().optional(),
  API_PORT: z.coerce.number().default(3100),
  INTERNAL_API_SECRET: z.string().default('internal-secret'),

  // Google Cloud Pub/Sub Configuration
  USE_PUBSUB: z
    .string()
    .transform((val) => val === 'true')
    .default('false'),
  GCP_PROJECT_ID: z.string().optional(),
  PUBSUB_EMULATOR_HOST: z.string().optional(),

  // Logging
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),

  // Monitoring
  ENABLE_METRICS: z
    .string()
    .transform((val) => val === 'true')
    .default('false'),
  METRICS_PORT: z.coerce.number().default(9090),
});

export type Env = z.infer<typeof envSchema>;

function loadEnv(): Env {
  try {
    return envSchema.parse(process.env);
  } catch (error) {
    if (error instanceof z.ZodError) {
      console.error('Environment validation failed:');
      error.errors.forEach((err) => {
        console.error(`  ${err.path.join('.')}: ${err.message}`);
      });
      process.exit(1);
    }
    throw error;
  }
}

export const env = loadEnv();
