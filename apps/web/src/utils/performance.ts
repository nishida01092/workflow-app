// Performance utility functions

/**
 * Throttle function execution
 */
export function throttle<T extends (...args: any[]) => any>(
  func: T,
  delay: number,
): (...args: Parameters<T>) => void {
  let timeoutId: NodeJS.Timeout | null = null;
  let lastExecTime = 0;

  return function (...args: Parameters<T>) {
    const currentTime = Date.now();

    if (currentTime - lastExecTime > delay) {
      lastExecTime = currentTime;
      func(...args);
    } else {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }

      timeoutId = setTimeout(
        () => {
          lastExecTime = Date.now();
          func(...args);
        },
        delay - (currentTime - lastExecTime),
      );
    }
  };
}

/**
 * Debounce function execution
 */
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  delay: number,
): (...args: Parameters<T>) => void {
  let timeoutId: NodeJS.Timeout | null = null;

  return function (...args: Parameters<T>) {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }

    timeoutId = setTimeout(() => {
      func(...args);
    }, delay);
  };
}

/**
 * Request idle callback with fallback
 */
export function requestIdleCallback(callback: () => void, options?: { timeout?: number }): number {
  if ('requestIdleCallback' in window) {
    return (window as any).requestIdleCallback(callback, options);
  }

  // Fallback for browsers that don't support requestIdleCallback
  const timeout = options?.timeout || 1;
  const timeoutId = setTimeout(callback, timeout);
  return timeoutId as unknown as number;
}

/**
 * Cancel idle callback with fallback
 */
export function cancelIdleCallback(id: number): void {
  if ('cancelIdleCallback' in window) {
    (window as any).cancelIdleCallback(id);
  } else {
    clearTimeout(id as unknown as NodeJS.Timeout);
  }
}

/**
 * Measure performance of a function
 */
export async function measurePerformance<T>(name: string, fn: () => T | Promise<T>): Promise<T> {
  const startMark = `${name}-start`;
  const endMark = `${name}-end`;
  const measureName = `${name}-duration`;

  performance.mark(startMark);

  try {
    const result = await fn();
    performance.mark(endMark);
    performance.measure(measureName, startMark, endMark);

    const measure = performance.getEntriesByName(measureName)[0];
    console.log(`Performance: ${name} took ${measure.duration.toFixed(2)}ms`);

    return result;
  } finally {
    // Clean up marks and measures
    performance.clearMarks(startMark);
    performance.clearMarks(endMark);
    performance.clearMeasures(measureName);
  }
}

/**
 * Batch DOM updates using requestAnimationFrame
 */
export function batchUpdates(updates: Array<() => void>): void {
  requestAnimationFrame(() => {
    updates.forEach((update) => update());
  });
}

/**
 * Create a memory-efficient LRU cache
 */
export class LRUCache<K, V> {
  private cache = new Map<K, V>();
  private maxSize: number;

  constructor(maxSize: number) {
    this.maxSize = maxSize;
  }

  get(key: K): V | undefined {
    const value = this.cache.get(key);
    if (value !== undefined) {
      // Move to end (most recently used)
      this.cache.delete(key);
      this.cache.set(key, value);
    }
    return value;
  }

  set(key: K, value: V): void {
    // Remove if exists (to update position)
    if (this.cache.has(key)) {
      this.cache.delete(key);
    }

    // Add to end
    this.cache.set(key, value);

    // Remove oldest if over capacity
    if (this.cache.size > this.maxSize) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey !== undefined) {
        this.cache.delete(firstKey);
      }
    }
  }

  clear(): void {
    this.cache.clear();
  }

  get size(): number {
    return this.cache.size;
  }
}

/**
 * Lazy load images with intersection observer
 */
export function lazyLoadImage(
  img: HTMLImageElement,
  src: string,
  options?: IntersectionObserverInit,
): () => void {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        img.src = src;
        observer.unobserve(img);
      }
    });
  }, options);

  observer.observe(img);

  // Return cleanup function
  return () => observer.unobserve(img);
}

/**
 * Memory usage monitor
 */
export function monitorMemoryUsage(
  callback: (usage: MemoryInfo) => void,
  interval = 5000,
): () => void {
  if (!('memory' in performance)) {
    console.warn('Performance memory API not available');
    return () => {};
  }

  const intervalId = setInterval(() => {
    const memory = (performance as any).memory;
    callback({
      usedJSHeapSize: memory.usedJSHeapSize,
      totalJSHeapSize: memory.totalJSHeapSize,
      jsHeapSizeLimit: memory.jsHeapSizeLimit,
    });
  }, interval);

  return () => clearInterval(intervalId);
}

interface MemoryInfo {
  usedJSHeapSize: number;
  totalJSHeapSize: number;
  jsHeapSizeLimit: number;
}

/**
 * Optimize large list rendering with virtual scrolling helper
 */
export function createVirtualScroller<T>(config: {
  items: T[];
  itemHeight: number;
  containerHeight: number;
}) {
  const { items, itemHeight, containerHeight } = config;

  const visibleCount = Math.ceil(containerHeight / itemHeight);
  const totalHeight = items.length * itemHeight;

  let scrollTop = 0;
  let startIndex = 0;
  let endIndex = visibleCount;

  const update = (newScrollTop: number) => {
    scrollTop = newScrollTop;
    startIndex = Math.floor(scrollTop / itemHeight);
    endIndex = Math.min(
      items.length,
      startIndex + visibleCount + 1, // +1 for partial visibility
    );
  };

  const getVisibleItems = () => {
    return items.slice(startIndex, endIndex).map((item, i) => ({
      item,
      index: startIndex + i,
      offsetY: (startIndex + i) * itemHeight,
    }));
  };

  return {
    totalHeight,
    update,
    getVisibleItems,
  };
}
