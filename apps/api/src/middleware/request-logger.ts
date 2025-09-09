import { Context, Next } from 'hono';
import { nanoid } from 'nanoid';
import { createLogger } from '@/services/logger';

export async function requestLogger(c: Context, next: Next) {
  const requestId = c.req.header('x-request-id') || nanoid();
  c.set('requestId', requestId);

  const logger = createLogger({
    middleware: 'request-logger',
    requestId,
  });

  const start = Date.now();
  const { method, path } = c.req;
  const query = c.req.query();

  // Log incoming request
  logger.info(
    {
      method,
      path,
      query: Object.keys(query).length > 0 ? query : undefined,
      headers: {
        'user-agent': c.req.header('user-agent'),
        'content-type': c.req.header('content-type'),
        'content-length': c.req.header('content-length'),
        'x-forwarded-for': c.req.header('x-forwarded-for'),
        'x-real-ip': c.req.header('x-real-ip'),
      },
      ip: c.req.header('x-forwarded-for') || c.req.header('x-real-ip') || 'unknown',
    },
    'Incoming request',
  );

  try {
    await next();
  } finally {
    const duration = Date.now() - start;
    const status = c.res.status;

    // Choose log level based on status code
    const level = status >= 500 ? 'error' : status >= 400 ? 'warn' : 'info';

    logger[level](
      {
        method,
        path,
        status,
        duration,
        responseSize: c.res.headers.get('content-length'),
      },
      `Request completed in ${duration}ms`,
    );
  }
}

// Request ID middleware - ensures request ID is available
export async function requestIdMiddleware(c: Context, next: Next) {
  const requestId = c.req.header('x-request-id') || nanoid();
  c.set('requestId', requestId);
  c.header('x-request-id', requestId);
  await next();
}
