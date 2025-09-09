import { Context, Next } from 'hono';
import { LRUCache } from 'lru-cache';
import { createHash } from 'crypto';

interface CacheOptions {
  ttl?: number;
  maxSize?: number;
  staleWhileRevalidate?: boolean;
  keyGenerator?: (c: Context) => string;
  shouldCache?: (c: Context) => boolean;
}

// Response cache
const responseCache = new LRUCache<
  string,
  {
    body: any;
    headers: Record<string, string>;
    status: number;
    timestamp: number;
  }
>({
  max: 1000,
  maxSize: 50 * 1024 * 1024, // 50MB
  ttl: 1000 * 60 * 5, // 5 minutes default
  sizeCalculation: (value) => JSON.stringify(value.body).length,
  updateAgeOnGet: true,
});

// ETag cache for conditional requests
const etagCache = new LRUCache<string, string>({
  max: 10000,
  ttl: 1000 * 60 * 60, // 1 hour
});

export function cacheMiddleware(options: CacheOptions = {}) {
  const {
    ttl = 1000 * 60 * 5, // 5 minutes
    staleWhileRevalidate = true,
    keyGenerator = defaultKeyGenerator,
    shouldCache = defaultShouldCache,
  } = options;

  return async function cache(c: Context, next: Next) {
    // Skip caching for non-GET requests by default
    if (!shouldCache(c)) {
      return next();
    }

    const cacheKey = keyGenerator(c);

    // Check for conditional request
    const ifNoneMatch = c.req.header('If-None-Match');
    if (ifNoneMatch) {
      const etag = etagCache.get(cacheKey);
      if (etag === ifNoneMatch) {
        return c.text('', 304 as any);
      }
    }

    // Check cache
    const cached = responseCache.get(cacheKey);
    if (cached) {
      // Check if stale
      const age = Date.now() - cached.timestamp;
      const isStale = age > ttl;

      if (!isStale || !staleWhileRevalidate) {
        // Serve from cache
        Object.entries(cached.headers).forEach(([key, value]) => {
          c.header(key, value);
        });
        c.header('X-Cache', 'HIT');
        c.header('X-Cache-Age', String(Math.floor(age / 1000)));

        return c.json(cached.body, cached.status as any);
      }

      // Serve stale content while revalidating
      if (staleWhileRevalidate && isStale) {
        // Return stale content immediately
        Object.entries(cached.headers).forEach(([key, value]) => {
          c.header(key, value);
        });
        c.header('X-Cache', 'STALE');
        c.header('X-Cache-Age', String(Math.floor(age / 1000)));

        // Revalidate in background
        setTimeout(async () => {
          try {
            await revalidateCache(c, next, cacheKey);
          } catch (error) {
            console.error('Cache revalidation error:', error);
          }
        }, 0);

        return c.json(cached.body, cached.status as any);
      }
    }

    // Cache miss - execute handler
    const originalJson = c.json.bind(c);
    let responseStatus: number;
    let responseHeaders: Record<string, string> = {};

    // Override json method to capture response
    (c as any).json = function (object: any, status?: number) {
      responseStatus = status || 200;

      // Generate ETag
      const etag = generateETag(object);
      c.header('ETag', etag);
      etagCache.set(cacheKey, etag);

      // Capture headers
      const headers = c.res.headers;
      headers.forEach((value, key) => {
        responseHeaders[key] = value;
      });

      // Cache the response
      if (status === 200 || status === 304) {
        responseCache.set(cacheKey, {
          body: object,
          headers: responseHeaders,
          status: responseStatus,
          timestamp: Date.now(),
        });
      }

      c.header('X-Cache', 'MISS');

      return originalJson(object, status as any);
    };

    await next();
  };
}

// Helper to revalidate cache in background
async function revalidateCache(c: Context, next: Next, cacheKey: string) {
  const tempContext = Object.create(c);
  const originalJson = tempContext.json.bind(tempContext);

  tempContext.json = function (object: any, status?: number) {
    if (status === 200) {
      responseCache.set(cacheKey, {
        body: object,
        headers: {},
        status: status,
        timestamp: Date.now(),
      });
    }
    return originalJson(object, status);
  };

  await next();
}

// Default key generator
function defaultKeyGenerator(c: Context): string {
  const url = c.req.url;
  const method = c.req.method;
  const authHeader = c.req.header('Authorization') || '';

  const hash = createHash('sha256');
  hash.update(method);
  hash.update(url);
  hash.update(authHeader);

  return hash.digest('hex');
}

// Default cache check
function defaultShouldCache(c: Context): boolean {
  return c.req.method === 'GET' && !c.req.url.includes('/executions/');
}

// Generate ETag for response
function generateETag(data: any): string {
  const hash = createHash('md5');
  hash.update(JSON.stringify(data));
  return `"${hash.digest('hex')}"`;
}

// Clear cache utility
export function clearCache(pattern?: string) {
  if (pattern) {
    // Clear specific pattern
    const keys = Array.from(responseCache.keys());
    keys.forEach((key) => {
      if (key.includes(pattern)) {
        responseCache.delete(key);
        etagCache.delete(key);
      }
    });
  } else {
    // Clear all
    responseCache.clear();
    etagCache.clear();
  }
}

// Get cache statistics
export function getCacheStats() {
  return {
    responseCache: {
      size: responseCache.size,
      maxSize: responseCache.max,
      calculatedSize: responseCache.calculatedSize,
    },
    etagCache: {
      size: etagCache.size,
      maxSize: etagCache.max,
    },
  };
}
