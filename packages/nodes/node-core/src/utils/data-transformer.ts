/**
 * Data transformation utilities for node data passing
 */

import type {
  DataTransform,
  MapTransform,
  FilterTransform,
  FormatTransform,
  ExtractTransform,
  CustomTransform,
} from '../types';
import { getValueByPath, setValueByPath } from './object-utils';

/**
 * Apply a transformation to data
 */
export async function applyTransform(
  data: any,
  transform: DataTransform
): Promise<any> {
  try {
    switch (transform.type) {
      case 'map':
        return applyMapTransform(data, transform.map!);
        
      case 'filter':
        return applyFilterTransform(data, transform.filter!);
        
      case 'format':
        return applyFormatTransform(data, transform.format!);
        
      case 'extract':
        return applyExtractTransform(data, transform.extract!);
        
      case 'reduce':
        return applyReduceTransform(data, transform);
        
      case 'custom':
        return await applyCustomTransform(data, transform.custom!);
        
      default:
        throw new Error(`Unknown transform type: ${(transform as any).type}`);
    }
  } catch (error: any) {
    throw new Error(`Transform failed: ${error.message}`);
  }
}

/**
 * Apply map transformation to convert data types
 */
function applyMapTransform(data: any, config: MapTransform): any {
  const { converter } = config;
  
  if (!converter) {
    return data;
  }
  
  // Handle built-in converters
  if (typeof converter === 'string') {
    switch (converter) {
      case 'toString':
        return String(data);
        
      case 'toNumber':
        const num = Number(data);
        if (isNaN(num)) {
          throw new Error(`Cannot convert "${data}" to number`);
        }
        return num;
        
      case 'toBoolean':
        if (typeof data === 'string') {
          const lower = data.toLowerCase();
          if (lower === 'true' || lower === '1' || lower === 'yes') return true;
          if (lower === 'false' || lower === '0' || lower === 'no') return false;
        }
        return Boolean(data);
        
      case 'toJSON':
        return typeof data === 'string' ? data : JSON.stringify(data);
        
      default:
        throw new Error(`Unknown converter: ${converter}`);
    }
  }
  
  // Handle custom converter function
  if (typeof converter === 'function') {
    return converter(data);
  }
  
  return data;
}

/**
 * Apply filter transformation to arrays
 */
function applyFilterTransform(data: any, config: FilterTransform): any {
  const { field, operator, value } = config;
  
  // Ensure data is an array
  if (!Array.isArray(data)) {
    // If not an array, treat as single item
    data = [data];
  }
  
  return data.filter((item: any) => {
    const fieldValue = field ? getValueByPath(item, field) : item;
    
    switch (operator) {
      case 'eq':
        return fieldValue === value;
        
      case 'ne':
        return fieldValue !== value;
        
      case 'gt':
        return fieldValue > value;
        
      case 'lt':
        return fieldValue < value;
        
      case 'gte':
        return fieldValue >= value;
        
      case 'lte':
        return fieldValue <= value;
        
      case 'contains':
        if (typeof fieldValue === 'string') {
          return fieldValue.includes(String(value));
        }
        if (Array.isArray(fieldValue)) {
          return fieldValue.includes(value);
        }
        return false;
        
      case 'regex':
        const regex = typeof value === 'string' ? new RegExp(value) : value;
        return regex.test(String(fieldValue));
        
      default:
        throw new Error(`Unknown filter operator: ${operator}`);
    }
  });
}

/**
 * Apply format transformation using template
 */
function applyFormatTransform(data: any, config: FormatTransform): string {
  const { template, variables } = config;
  let result = template;
  
  // Replace variables in template
  for (const [key, path] of Object.entries(variables)) {
    const value = getValueByPath(data, path);
    const placeholder = new RegExp(`\\{${key}\\}`, 'g');
    result = result.replace(placeholder, String(value ?? ''));
  }
  
  // Also support direct field references like {data.field}
  const directReferences = template.match(/\{([^}]+)\}/g);
  if (directReferences) {
    for (const ref of directReferences) {
      const path = ref.slice(1, -1); // Remove { }
      if (!variables[path]) {
        const value = getValueByPath(data, path);
        result = result.replace(ref, String(value ?? ''));
      }
    }
  }
  
  return result;
}

/**
 * Apply extract transformation to pick specific fields
 */
function applyExtractTransform(data: any, config: ExtractTransform): any {
  const { fields, flatten } = config;
  
  if (Array.isArray(data)) {
    // Apply extraction to each item in array
    return data.map(item => extractFields(item, fields, flatten));
  } else {
    // Apply extraction to single object
    return extractFields(data, fields, flatten);
  }
}

/**
 * Extract specific fields from an object
 */
function extractFields(data: any, fields: string[], flatten?: boolean): any {
  const result: any = {};
  
  for (const field of fields) {
    const value = getValueByPath(data, field);
    
    if (value !== undefined) {
      if (flatten && field.includes('.')) {
        // Use only the last part of the path as the key
        const key = field.split('.').pop()!;
        result[key] = value;
      } else {
        // Preserve the full path structure
        setValueByPath(result, field, value);
      }
    }
  }
  
  return result;
}

/**
 * Apply reduce transformation to aggregate data
 */
function applyReduceTransform(data: any, transform: DataTransform): any {
  if (!Array.isArray(data)) {
    throw new Error('Reduce transform requires array input');
  }
  
  // Common reduce operations
  const reduceOp = (transform as any).reduce;
  
  if (!reduceOp) {
    throw new Error('Reduce operation not specified');
  }
  
  switch (reduceOp.operation) {
    case 'sum':
      return data.reduce((acc, val) => {
        const num = reduceOp.field ? getValueByPath(val, reduceOp.field) : val;
        return acc + (Number(num) || 0);
      }, 0);
      
    case 'avg':
      if (data.length === 0) return 0;
      const sum = data.reduce((acc, val) => {
        const num = reduceOp.field ? getValueByPath(val, reduceOp.field) : val;
        return acc + (Number(num) || 0);
      }, 0);
      return sum / data.length;
      
    case 'min':
      return data.reduce((min, val) => {
        const num = reduceOp.field ? getValueByPath(val, reduceOp.field) : val;
        return Math.min(min, Number(num) || Infinity);
      }, Infinity);
      
    case 'max':
      return data.reduce((max, val) => {
        const num = reduceOp.field ? getValueByPath(val, reduceOp.field) : val;
        return Math.max(max, Number(num) || -Infinity);
      }, -Infinity);
      
    case 'count':
      return data.length;
      
    case 'join':
      return data.map(val => {
        return reduceOp.field ? getValueByPath(val, reduceOp.field) : val;
      }).join(reduceOp.separator || ', ');
      
    case 'group':
      const grouped: Record<string, any[]> = {};
      for (const item of data) {
        const key = getValueByPath(item, reduceOp.field);
        if (!grouped[key]) {
          grouped[key] = [];
        }
        grouped[key].push(item);
      }
      return grouped;
      
    default:
      throw new Error(`Unknown reduce operation: ${reduceOp.operation}`);
  }
}

/**
 * Apply custom transformation using user-provided function
 */
async function applyCustomTransform(data: any, config: CustomTransform): Promise<any> {
  const { function: funcCode, async: isAsync } = config;
  
  try {
    if (isAsync) {
      // Create async function
      const func = new Function('data', `
        return (async function() {
          ${funcCode}
        })()
      `);
      return await func(data);
    } else {
      // Create sync function
      const func = new Function('data', funcCode);
      return func(data);
    }
  } catch (error: any) {
    throw new Error(`Custom transform error: ${error.message}`);
  }
}

/**
 * Chain multiple transformations
 */
export async function chainTransforms(
  data: any,
  transforms: DataTransform[]
): Promise<any> {
  let result = data;
  
  for (const transform of transforms) {
    result = await applyTransform(result, transform);
  }
  
  return result;
}

/**
 * Create a transformation pipeline
 */
export function createTransformPipeline(
  transforms: DataTransform[]
): (data: any) => Promise<any> {
  return async (data: any) => {
    return chainTransforms(data, transforms);
  };
}

/**
 * Validate a transformation configuration
 */
export function validateTransform(transform: DataTransform): { valid: boolean; error?: string } {
  try {
    switch (transform.type) {
      case 'map':
        if (!transform.map) {
          return { valid: false, error: 'Map configuration missing' };
        }
        break;
        
      case 'filter':
        if (!transform.filter) {
          return { valid: false, error: 'Filter configuration missing' };
        }
        if (!transform.filter.operator) {
          return { valid: false, error: 'Filter operator missing' };
        }
        break;
        
      case 'format':
        if (!transform.format) {
          return { valid: false, error: 'Format configuration missing' };
        }
        if (!transform.format.template) {
          return { valid: false, error: 'Format template missing' };
        }
        break;
        
      case 'extract':
        if (!transform.extract) {
          return { valid: false, error: 'Extract configuration missing' };
        }
        if (!transform.extract.fields || transform.extract.fields.length === 0) {
          return { valid: false, error: 'Extract fields missing' };
        }
        break;
        
      case 'custom':
        if (!transform.custom) {
          return { valid: false, error: 'Custom configuration missing' };
        }
        if (!transform.custom.function) {
          return { valid: false, error: 'Custom function missing' };
        }
        break;
        
      default:
        return { valid: false, error: `Unknown transform type: ${(transform as any).type}` };
    }
    
    return { valid: true };
  } catch (error: any) {
    return { valid: false, error: error.message };
  }
}

/**
 * Helper to create common transformations
 */
export const Transforms = {
  toString: (): DataTransform => ({
    type: 'map',
    map: { from: 'any', to: 'string', converter: 'toString' }
  }),
  
  toNumber: (): DataTransform => ({
    type: 'map',
    map: { from: 'any', to: 'number', converter: 'toNumber' }
  }),
  
  toBoolean: (): DataTransform => ({
    type: 'map',
    map: { from: 'any', to: 'boolean', converter: 'toBoolean' }
  }),
  
  toJSON: (): DataTransform => ({
    type: 'map',
    map: { from: 'any', to: 'string', converter: 'toJSON' }
  }),
  
  filter: (field: string, operator: FilterTransform['operator'], value: any): DataTransform => ({
    type: 'filter',
    filter: { field, operator, value }
  }),
  
  format: (template: string, variables: Record<string, string> = {}): DataTransform => ({
    type: 'format',
    format: { template, variables }
  }),
  
  extract: (fields: string[], flatten = false): DataTransform => ({
    type: 'extract',
    extract: { fields, flatten }
  }),
  
  custom: (func: string, async = false): DataTransform => ({
    type: 'custom',
    custom: { function: func, async }
  }),
};