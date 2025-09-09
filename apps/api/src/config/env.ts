import { z } from 'zod';

const envSchema = z.object({
  // Server configuration
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(3100),
  HOST: z.string().default('0.0.0.0'),
  API_PORT: z.coerce.number().optional(),
  API_HOST: z.string().optional(),

  // Database configuration (PostgreSQL only)
  DATABASE_URL: z.string().default('postgresql://localhost:5432/workflow-app'),

  // GCP configuration
  GCP_PROJECT_ID: z.string().optional(),
  USE_PUBSUB: z.coerce.boolean().default(false),

  // Pub/Sub configuration (when USE_PUBSUB is true)
  PUBSUB_IMAGE_PROCESSING_TOPIC: z.string().optional(),
  PUBSUB_IMAGE_PROCESSING_SUBSCRIPTION: z.string().optional(),
  PUBSUB_WORKFLOW_EVENTS_TOPIC: z.string().optional(),

  // GCS Bucket configuration
  GCS_BUCKET_UPLOADS: z.string().optional(),
  GCS_BUCKET_PROCESSED: z.string().optional(),
  GCS_BUCKET_TEMP: z.string().optional(),

  // CORS configuration
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:5173')
    .transform((val) => val.split(',')),

  // API configuration
  API_URL: z.string().optional(),

  // Security
  CREDENTIAL_ENCRYPTION_KEY: z.string().optional(),
  ENCRYPTION_KEY: z.string().optional(),

  // Rate limiting
  RATE_LIMIT_WINDOW_MS: z.coerce.number().default(60 * 1000), // 1 minute
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().default(100),

  // Image processing
  MAX_IMAGE_SIZE_MB: z.coerce.number().default(10),
  IMAGE_PROCESSING_TIMEOUT_MS: z.coerce.number().default(30 * 1000), // 30 seconds

  // Queue configuration
  JOB_CONCURRENCY: z.coerce.number().default(5),
  JOB_MAX_ATTEMPTS: z.coerce.number().default(3),
  JOB_BACKOFF_DELAY_MS: z.coerce.number().default(5000),

  // Logging
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  LOG_FORMAT: z.enum(['json', 'pretty']).default('json'),
});

type Env = z.infer<typeof envSchema>;

function loadEnv(): Env {
  try {
    return envSchema.parse(process.env);
  } catch (error) {
    if (error instanceof z.ZodError) {
      console.error('❌ Invalid environment variables:');
      console.error(error.flatten().fieldErrors);
      process.exit(1);
    }
    throw error;
  }
}

export const env = loadEnv();
export type { Env };
