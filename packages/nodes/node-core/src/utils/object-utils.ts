/**
 * Utility functions for object manipulation in data passing
 */

/**
 * Get value from object by dot notation path
 * Supports array notation like items[0].name
 */
export function getValueByPath(obj: any, path: string): any {
  if (!obj || !path) return undefined;
  
  const parts = path.split('.');
  let current = obj;
  
  for (const part of parts) {
    // Handle array notation like items[0]
    const match = part.match(/^(.+)\[(\d+)\]$/);
    if (match) {
      const [, key, index] = match;
      if (key && index) {
        current = current?.[key]?.[parseInt(index, 10)];
      }
    } else {
      current = current?.[part];
    }
    
    if (current === undefined) return undefined;
  }
  
  return current;
}

/**
 * Set value in object by dot notation path
 * Creates nested objects as needed
 */
export function setValueByPath(obj: any, path: string, value: any): void {
  if (!obj || !path) return;
  
  const parts = path.split('.');
  const last = parts.pop()!;
  
  let current = obj;
  for (const part of parts) {
    // Handle array notation
    const match = part.match(/^(.+)\[(\d+)\]$/);
    if (match) {
      const [, key, index] = match;
      if (key && index) {
        const idx = parseInt(index, 10);
        
        if (!current[key]) {
          current[key] = [];
        }
        if (!current[key][idx]) {
          current[key][idx] = {};
        }
        current = current[key][idx];
      }
    } else {
      if (!current[part]) {
        current[part] = {};
      }
      current = current[part];
    }
  }
  
  // Handle array notation in last part
  const match = last.match(/^(.+)\[(\d+)\]$/);
  if (match) {
    const [, key, index] = match;
    if (key && index) {
      const idx = parseInt(index, 10);
      if (!current[key]) {
        current[key] = [];
      }
      current[key][idx] = value;
    }
  } else {
    current[last] = value;
  }
}

/**
 * Deep clone an object
 * Handles Date, Array, Buffer, and plain objects
 */
export function deepClone<T>(obj: T): T {
  if (obj === null || typeof obj !== 'object') return obj;
  if (obj instanceof Date) return new Date(obj.getTime()) as any;
  if (obj instanceof Array) return obj.map(item => deepClone(item)) as any;
  if (obj instanceof Buffer) return Buffer.from(obj) as any;
  
  const cloned = {} as T;
  for (const key in obj) {
    if (obj.hasOwnProperty(key)) {
      cloned[key] = deepClone(obj[key]);
    }
  }
  
  return cloned;
}

/**
 * Merge objects deeply
 * Later sources override properties in earlier sources
 */
export function deepMerge(target: any, ...sources: any[]): any {
  if (!sources.length) return target;
  
  const source = sources.shift();
  
  if (isObject(target) && isObject(source)) {
    for (const key in source) {
      if (isObject(source[key])) {
        if (!target[key]) Object.assign(target, { [key]: {} });
        deepMerge(target[key], source[key]);
      } else {
        Object.assign(target, { [key]: source[key] });
      }
    }
  }
  
  return deepMerge(target, ...sources);
}

/**
 * Check if value is a plain object
 */
function isObject(item: any): boolean {
  return item && typeof item === 'object' && !Array.isArray(item) && !(item instanceof Date) && !(item instanceof Buffer);
}

/**
 * Get all paths in an object
 * Returns array of dot notation paths
 */
export function getAllPaths(obj: any, prefix = ''): string[] {
  const paths: string[] = [];
  
  if (!obj || typeof obj !== 'object') {
    return paths;
  }
  
  for (const key in obj) {
    if (obj.hasOwnProperty(key)) {
      const path = prefix ? `${prefix}.${key}` : key;
      paths.push(path);
      
      const value = obj[key];
      
      // Handle arrays
      if (Array.isArray(value)) {
        value.forEach((item, index) => {
          const arrayPath = `${path}[${index}]`;
          paths.push(arrayPath);
          
          if (typeof item === 'object' && item !== null) {
            paths.push(...getAllPaths(item, arrayPath));
          }
        });
      }
      // Handle objects
      else if (typeof value === 'object' && value !== null && !(value instanceof Date) && !(value instanceof Buffer)) {
        paths.push(...getAllPaths(value, path));
      }
    }
  }
  
  return paths;
}

/**
 * Flatten a nested object
 * Returns object with dot notation keys
 */
export function flattenObject(obj: any, prefix = ''): Record<string, any> {
  const flattened: Record<string, any> = {};
  
  for (const key in obj) {
    if (obj.hasOwnProperty(key)) {
      const path = prefix ? `${prefix}.${key}` : key;
      const value = obj[key];
      
      if (value === null || value === undefined) {
        flattened[path] = value;
      } else if (typeof value === 'object' && !(value instanceof Date) && !(value instanceof Buffer) && !Array.isArray(value)) {
        Object.assign(flattened, flattenObject(value, path));
      } else {
        flattened[path] = value;
      }
    }
  }
  
  return flattened;
}

/**
 * Unflatten an object with dot notation keys
 * Returns nested object structure
 */
export function unflattenObject(flat: Record<string, any>): any {
  const unflattened: any = {};
  
  for (const [path, value] of Object.entries(flat)) {
    setValueByPath(unflattened, path, value);
  }
  
  return unflattened;
}

/**
 * Check if object has a value at path
 */
export function hasPath(obj: any, path: string): boolean {
  return getValueByPath(obj, path) !== undefined;
}

/**
 * Delete a value at path
 */
export function deletePath(obj: any, path: string): boolean {
  if (!obj || !path) return false;
  
  const parts = path.split('.');
  const last = parts.pop()!;
  
  let current = obj;
  for (const part of parts) {
    current = current?.[part];
    if (current === undefined) return false;
  }
  
  if (current && last in current) {
    delete current[last];
    return true;
  }
  
  return false;
}

/**
 * Get the type of value at path
 */
export function getTypeAtPath(obj: any, path: string): string | null {
  const value = getValueByPath(obj, path);
  
  if (value === undefined) return null;
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  if (value instanceof Date) return 'date';
  if (value instanceof Buffer) return 'buffer';
  
  return typeof value;
}