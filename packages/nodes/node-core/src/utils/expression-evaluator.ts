/**
 * Safe JavaScript expression evaluator for data binding
 */

export interface EvaluationOptions {
  sandbox?: boolean;
  timeout?: number;
  allowedGlobals?: string[];
}

/**
 * Safely evaluate JavaScript expressions with sandboxing
 * Note: In browser environments, vm module is not available,
 * so we use Function constructor with safety checks
 */
export async function evaluateExpression(
  code: string,
  inputs: Record<string, any>,
  options: EvaluationOptions = {}
): Promise<any> {
  const {
    sandbox = true,
    timeout = 5000,
    allowedGlobals = ['Math', 'Date', 'JSON', 'Object', 'Array', 'String', 'Number', 'Boolean']
  } = options;
  
  // Check if we're in Node.js environment with vm module
  const isNode = typeof process !== 'undefined' && process.versions && process.versions.node;
  
  if (isNode && sandbox) {
    // Use Node.js vm module for true sandboxing
    try {
      const vm = await import('vm');
      return evaluateInVM(vm, code, inputs, allowedGlobals, timeout);
    } catch (error) {
      // Fallback to Function constructor if vm is not available
      console.warn('VM module not available, falling back to Function constructor');
      return evaluateWithFunction(code, inputs, allowedGlobals);
    }
  } else {
    // Browser environment or sandbox disabled
    return evaluateWithFunction(code, inputs, allowedGlobals);
  }
}

/**
 * Evaluate expression using Node.js vm module
 */
async function evaluateInVM(
  vm: any,
  code: string,
  inputs: Record<string, any>,
  allowedGlobals: string[],
  timeout: number
): Promise<any> {
  // Create sandbox context
  const context: any = {
    inputs,
    result: undefined,
  };
  
  // Add allowed globals
  for (const global of allowedGlobals) {
    if (global in globalThis) {
      context[global] = (globalThis as any)[global];
    }
  }
  
  // Wrap code to return result
  const wrappedCode = `
    try {
      result = (function() {
        ${code}
      })();
    } catch (error) {
      result = { __error: error.message };
    }
  `;
  
  // Create and run script in sandbox
  try {
    const script = new vm.Script(wrappedCode);
    const vmContext = vm.createContext(context);
    
    script.runInContext(vmContext, { timeout });
    
    if (context.result?.__error) {
      throw new Error(context.result.__error);
    }
    
    return context.result;
  } catch (error: any) {
    throw new Error(`Expression evaluation failed: ${error.message}`);
  }
}

/**
 * Evaluate expression using Function constructor (less secure but cross-platform)
 */
function evaluateWithFunction(
  code: string,
  inputs: Record<string, any>,
  allowedGlobals: string[]
): any {
  // Validate code for basic safety
  validateCode(code);
  
  // Create a limited scope
  const scope: any = {
    inputs,
  };
  
  // Add allowed globals
  for (const global of allowedGlobals) {
    if (global in globalThis) {
      scope[global] = (globalThis as any)[global];
    }
  }
  
  // Create function with limited scope
  const func = new Function(...Object.keys(scope), `
    'use strict';
    try {
      ${code.includes('return') ? code : `return ${code}`}
    } catch (error) {
      throw new Error('Expression error: ' + error.message);
    }
  `);
  
  try {
    return func(...Object.values(scope));
  } catch (error: any) {
    throw new Error(`Expression evaluation failed: ${error.message}`);
  }
}

/**
 * Basic code validation to prevent obvious security issues
 */
function validateCode(code: string): void {
  // Check for dangerous patterns
  const dangerousPatterns = [
    /\beval\b/,
    /\bFunction\b/,
    /\brequire\b/,
    /\bimport\b/,
    /\bexport\b/,
    /\bprocess\b/,
    /\bglobal\b/,
    /\bwindow\b/,
    /\bdocument\b/,
    /\b__proto__\b/,
    /\bconstructor\b/,
    /\bprototype\b/,
  ];
  
  for (const pattern of dangerousPatterns) {
    if (pattern.test(code)) {
      throw new Error(`Unsafe code pattern detected: ${pattern}`);
    }
  }
  
  // Check for reasonable code length
  if (code.length > 10000) {
    throw new Error('Expression too long (max 10000 characters)');
  }
}

/**
 * Compile an expression for repeated evaluation
 * Returns a function that can be called with different inputs
 */
export function compileExpression(
  code: string,
  options: EvaluationOptions = {}
): (inputs: Record<string, any>) => Promise<any> {
  // Validate code once
  validateCode(code);
  
  return async (inputs: Record<string, any>) => {
    return evaluateExpression(code, inputs, options);
  };
}

/**
 * Extract variable references from an expression
 * Useful for determining dependencies
 */
export function extractVariables(code: string): string[] {
  const variables = new Set<string>();
  
  // Match patterns like inputs.nodeId or inputs['nodeId']
  const patterns = [
    /inputs\.(\w+)/g,
    /inputs\['([^']+)'\]/g,
    /inputs\["([^"]+)"\]/g,
  ];
  
  for (const pattern of patterns) {
    let match;
    while ((match = pattern.exec(code)) !== null) {
      if (match[1]) {
        variables.add(match[1]);
      }
    }
  }
  
  return Array.from(variables);
}

/**
 * Create a safe evaluation context with helper functions
 */
export function createEvaluationContext(
  inputs: Record<string, any>,
  helpers: Record<string, any> = {}
): Record<string, any> {
  return {
    inputs,
    // Add common helper functions
    sum: (arr: number[]) => arr.reduce((a, b) => a + b, 0),
    avg: (arr: number[]) => arr.reduce((a, b) => a + b, 0) / arr.length,
    min: (arr: number[]) => Math.min(...arr),
    max: (arr: number[]) => Math.max(...arr),
    round: (n: number, decimals = 0) => Math.round(n * Math.pow(10, decimals)) / Math.pow(10, decimals),
    format: (template: string, ...args: any[]) => {
      let result = template;
      args.forEach((arg, i) => {
        result = result.replace(new RegExp(`\\{${i}\\}`, 'g'), String(arg));
      });
      return result;
    },
    ...helpers,
  };
}

/**
 * Validate an expression without executing it
 */
export function validateExpression(code: string): { valid: boolean; error?: string } {
  try {
    validateCode(code);
    
    // Try to parse as JavaScript
    new Function(`return (function() { ${code} })`);
    
    return { valid: true };
  } catch (error: any) {
    return { valid: false, error: error.message };
  }
}