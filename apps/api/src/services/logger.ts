import pino from 'pino';
import { env } from '@/config/env';

// Create the base logger instance
export const logger = pino({
  level: env.LOG_LEVEL,
  transport:
    env.NODE_ENV === 'development'
      ? {
          target: 'pino-pretty',
          options: {
            colorize: true,
            ignore: 'pid,hostname',
            translateTime: 'SYS:standard',
          },
        }
      : undefined,
  formatters: {
    level: (label) => ({ level: label }),
  },
  timestamp: pino.stdTimeFunctions.isoTime,
  redact: {
    paths: [
      'password',
      'token',
      'secret',
      'apiKey',
      '*.password',
      '*.token',
      '*.secret',
      '*.apiKey',
    ],
    censor: '[REDACTED]',
  },
  serializers: {
    req: pino.stdSerializers.req,
    res: pino.stdSerializers.res,
    err: pino.stdSerializers.err,
  },
  base: {
    env: env.NODE_ENV,
    pid: process.pid,
  },
});

// Context-aware logger factory
export function createLogger(context: Record<string, any>) {
  return logger.child(context);
}

// Specialized loggers
export const apiLogger = createLogger({ component: 'api' });
export const queueLogger = createLogger({ component: 'queue' });
export const dbLogger = createLogger({ component: 'database' });
export const imageLogger = createLogger({ component: 'image-processing' });
