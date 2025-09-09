import { Context, Next } from 'hono';
import { performance } from 'perf_hooks';

export interface PerformanceMetrics {
  duration: number;
  memory: {
    heapUsed: number;
    heapTotal: number;
    external: number;
    rss: number;
  };
  timestamp: number;
}

// Performance monitoring middleware
export async function performanceMonitor(c: Context, next: Next) {
  const start = performance.now();
  const startMemory = process.memoryUsage();

  await next();

  const duration = performance.now() - start;
  const endMemory = process.memoryUsage();

  const metrics: PerformanceMetrics = {
    duration,
    memory: {
      heapUsed: endMemory.heapUsed - startMemory.heapUsed,
      heapTotal: endMemory.heapTotal - startMemory.heapTotal,
      external: endMemory.external - startMemory.external,
      rss: endMemory.rss - startMemory.rss,
    },
    timestamp: Date.now(),
  };

  // Add performance headers
  c.header('X-Response-Time', `${duration.toFixed(2)}ms`);
  c.header('X-Memory-Used', `${(metrics.memory.heapUsed / 1024 / 1024).toFixed(2)}MB`);

  // Log slow requests
  if (duration > 100) {
    // 100ms threshold
    console.warn('Slow request detected', {
      path: c.req.path,
      method: c.req.method,
      duration: `${duration.toFixed(2)}ms`,
      memory: `${(metrics.memory.heapUsed / 1024 / 1024).toFixed(2)}MB`,
    });
  }

  // Store metrics for analysis
  c.set('performanceMetrics', metrics);
}
