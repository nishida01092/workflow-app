/**
 * Base class for nodes with data passing capabilities
 */

import { BaseNode } from './node';
import type {
  NodeContext,
  NodeExecutionResult,
  NodeInput,
  NodeMetadata,
  NodeOutputSchema,
  NodeInputRequirements,
  DataBinding,
  DataType,
  InputRequirement,
} from './types';
import { evaluateExpression } from './utils/expression-evaluator';
import { applyTransform } from './utils/data-transformer';
import { getValueByPath } from './utils/object-utils';

/**
 * Enhanced base node with data passing capabilities
 */
export abstract class DataPassingNode extends BaseNode {
  private bindingsCache: Map<string, any> = new Map();
  private outputSchemaCache: NodeOutputSchema | null = null;
  private inputRequirementsCache: NodeInputRequirements | null = null;
  
  constructor(metadata: NodeMetadata) {
    super(metadata);
  }
  
  /**
   * Get the output schema for this node
   * Used for design-time data discovery
   */
  abstract getOutputSchema(): NodeOutputSchema;
  
  /**
   * Get the input requirements for this node
   * Used for validation and UI hints
   */
  abstract getInputRequirements(): NodeInputRequirements;
  
  /**
   * Get sample output data for preview/testing
   * Can be overridden by subclasses for custom sample data
   */
  async getSampleOutput(_inputs?: any): Promise<any> {
    const schema = this.getCachedOutputSchema();
    const sample: any = {};
    
    // Generate sample data from schema
    for (const [key, field] of Object.entries(schema.staticFields)) {
      if (field.example !== undefined) {
        sample[key] = field.example;
      } else {
        sample[key] = this.getDefaultValue(field.type);
      }
    }
    
    // Add dynamic fields sample if defined
    if (schema.dynamicFields) {
      sample['_dynamic'] = {
        pattern: schema.dynamicFields.pattern,
        type: schema.dynamicFields.type,
        description: schema.dynamicFields.description,
      };
    }
    
    return sample;
  }
  
  /**
   * Check if this node can accept data from a source node
   */
  canAcceptDataFrom(sourceNode: DataPassingNode): boolean {
    const sourceSchema = sourceNode.getCachedOutputSchema();
    const requirements = this.getCachedInputRequirements();
    
    // Check if required inputs can be satisfied
    for (const [, requirement] of Object.entries(requirements.required)) {
      const canSatisfy = this.canSatisfyRequirement(requirement, sourceSchema);
      if (!canSatisfy) {
        return false;
      }
    }
    
    return true;
  }
  
  /**
   * Get suggested bindings when connecting to a source node
   */
  getSuggestedBindings(sourceNode: DataPassingNode): Record<string, DataBinding> {
    const sourceSchema = sourceNode.getCachedOutputSchema();
    const requirements = this.getCachedInputRequirements();
    const suggestions: Record<string, DataBinding> = {};
    
    // Try to auto-match fields based on names and types
    for (const [paramId, requirement] of Object.entries(requirements.required)) {
      const matchingField = this.findMatchingField(paramId, requirement, sourceSchema);
      
      if (matchingField) {
        suggestions[paramId] = {
          type: 'dynamic',
          dynamic: {
            sourceNodeId: sourceNode.getMetadata().id,
            fieldPath: matchingField,
          },
        };
      }
    }
    
    return suggestions;
  }
  
  /**
   * Apply data bindings to parameters before execution
   */
  protected async applyDataBindings(
    parameters: Record<string, any>,
    inputData: Record<string, any>
  ): Promise<Record<string, any>> {
    const boundParameters: Record<string, any> = {};
    
    for (const [key, value] of Object.entries(parameters)) {
      if (this.isDataBinding(value)) {
        try {
          boundParameters[key] = await this.resolveBinding(value, inputData);
        } catch (error: any) {
          console.error(`Failed to resolve binding for ${key}:`, error);
          // Use fallback value if available
          if (value.dynamic?.fallback !== undefined) {
            boundParameters[key] = value.dynamic.fallback;
          } else {
            // Keep original value or null
            boundParameters[key] = null;
          }
        }
      } else {
        boundParameters[key] = value;
      }
    }
    
    return boundParameters;
  }
  
  /**
   * Resolve a data binding to its actual value
   */
  private async resolveBinding(
    binding: DataBinding,
    inputData: Record<string, any>
  ): Promise<any> {
    // Check cache first for performance
    const cacheKey = this.getCacheKey(binding, inputData);
    if (this.bindingsCache.has(cacheKey)) {
      return this.bindingsCache.get(cacheKey);
    }
    
    let result: any;
    
    switch (binding.type) {
      case 'static':
        result = binding.static?.value;
        break;
        
      case 'dynamic':
        if (!binding.dynamic) {
          throw new Error('Dynamic binding configuration missing');
        }
        
        const sourceData = inputData[binding.dynamic.sourceNodeId];
        if (!sourceData) {
          throw new Error(`Source node ${binding.dynamic.sourceNodeId} not found in inputs`);
        }
        
        let value = getValueByPath(sourceData, binding.dynamic.fieldPath);
        
        // Apply transformation if specified
        if (binding.dynamic.transform) {
          value = await applyTransform(value, binding.dynamic.transform);
        }
        
        result = value;
        break;
        
      case 'expression':
        if (!binding.expression) {
          throw new Error('Expression binding configuration missing');
        }
        
        result = await evaluateExpression(
          binding.expression.code,
          inputData,
          {
            sandbox: binding.expression.sandbox ?? true,
            timeout: binding.expression.timeout ?? 5000,
          }
        );
        break;
        
      default:
        throw new Error(`Unknown binding type: ${(binding as any).type}`);
    }
    
    // Cache the result for performance
    this.bindingsCache.set(cacheKey, result);
    
    return result;
  }
  
  /**
   * Check if a value is a data binding
   */
  private isDataBinding(value: any): value is DataBinding {
    return value && 
           typeof value === 'object' && 
           'type' in value &&
           ['static', 'dynamic', 'expression'].includes(value.type);
  }
  
  /**
   * Check if a requirement can be satisfied by output schema
   */
  private canSatisfyRequirement(
    requirement: InputRequirement,
    schema: NodeOutputSchema
  ): boolean {
    const acceptedTypes = Array.isArray(requirement.type) 
      ? requirement.type 
      : [requirement.type];
    
    // Check static fields
    for (const field of Object.values(schema.staticFields)) {
      if (acceptedTypes.includes(field.type) || acceptedTypes.includes('any')) {
        return true;
      }
    }
    
    // Check dynamic fields
    if (schema.dynamicFields) {
      if (acceptedTypes.includes(schema.dynamicFields.type) || acceptedTypes.includes('any')) {
        return true;
      }
    }
    
    return false;
  }
  
  /**
   * Find matching field in source schema for a parameter
   */
  private findMatchingField(
    paramId: string,
    requirement: InputRequirement,
    sourceSchema: NodeOutputSchema
  ): string | null {
    const acceptedTypes = Array.isArray(requirement.type)
      ? requirement.type
      : [requirement.type];
    
    // First, try exact name match
    if (sourceSchema.staticFields[paramId]) {
      const field = sourceSchema.staticFields[paramId];
      if (acceptedTypes.includes(field.type) || acceptedTypes.includes('any')) {
        return paramId;
      }
    }
    
    // Then, try similar names (case-insensitive)
    const lowerParamId = paramId.toLowerCase();
    for (const [fieldName, field] of Object.entries(sourceSchema.staticFields)) {
      if (fieldName.toLowerCase() === lowerParamId) {
        if (acceptedTypes.includes(field.type) || acceptedTypes.includes('any')) {
          return fieldName;
        }
      }
    }
    
    // Finally, try to match by type only (first matching type)
    for (const [fieldName, field] of Object.entries(sourceSchema.staticFields)) {
      if (acceptedTypes.includes(field.type) || acceptedTypes.includes('any')) {
        return fieldName;
      }
    }
    
    return null;
  }
  
  /**
   * Get default value for a data type
   */
  private getDefaultValue(type: DataType): any {
    switch (type) {
      case 'string':
        return 'sample';
      case 'number':
        return 0;
      case 'boolean':
        return false;
      case 'array':
        return [];
      case 'object':
        return {};
      case 'json':
        return {};
      case 'buffer':
        return Buffer.from('');
      case 'text':
        return '';
      case 'image':
        return null;
      case 'any':
        return null;
      default:
        return null;
    }
  }
  
  /**
   * Get cache key for a binding
   */
  private getCacheKey(binding: DataBinding, inputData: Record<string, any>): string {
    const inputKeys = Object.keys(inputData).sort().join(',');
    return JSON.stringify({ binding, inputKeys });
  }
  
  /**
   * Get cached output schema
   */
  private getCachedOutputSchema(): NodeOutputSchema {
    if (!this.outputSchemaCache) {
      this.outputSchemaCache = this.getOutputSchema();
    }
    return this.outputSchemaCache;
  }
  
  /**
   * Get cached input requirements
   */
  private getCachedInputRequirements(): NodeInputRequirements {
    if (!this.inputRequirementsCache) {
      this.inputRequirementsCache = this.getInputRequirements();
    }
    return this.inputRequirementsCache;
  }
  
  /**
   * Clear all caches
   */
  protected clearCaches(): void {
    this.bindingsCache.clear();
    this.outputSchemaCache = null;
    this.inputRequirementsCache = null;
  }
  
  /**
   * Enhanced execute method with data binding support
   */
  async execute(inputs: NodeInput, context: NodeContext): Promise<NodeExecutionResult> {
    // Validate inputs first
    await this.validate(inputs, context);
    
    // Apply data bindings to parameters
    const boundParameters = await this.applyDataBindings(
      this.parameters,
      inputs
    );
    
    // Update parameters with bound values
    for (const [key, value] of Object.entries(boundParameters)) {
      this.parameters[key] = value;
    }
    
    // Call the implementation-specific execute method
    return this.executeWithBoundParameters(inputs, context);
  }
  
  /**
   * Execute with parameters already bound
   * This should be implemented by subclasses
   */
  protected abstract executeWithBoundParameters(
    inputs: NodeInput,
    context: NodeContext
  ): Promise<NodeExecutionResult>;
  
  /**
   * Enhanced validation with input requirements
   */
  override async validate(inputs: NodeInput, _context: NodeContext): Promise<void> {
    const requirements = this.getCachedInputRequirements();
    
    // Check required inputs
    for (const [inputId, requirement] of Object.entries(requirements.required)) {
      if (!(inputId in inputs) && requirement.from !== 'any') {
        throw new Error(`Required input '${inputId}' is missing`);
      }
      
      // Type validation if input exists
      if (inputId in inputs) {
        const value = inputs[inputId];
        if (!this.validateType(value, requirement.type)) {
          throw new Error(`Input '${inputId}' has invalid type`);
        }
      }
    }
    
    // Run custom validation if defined
    if (requirements.validation?.custom) {
      const result = requirements.validation.custom(inputs);
      if (typeof result === 'string') {
        throw new Error(result);
      }
      if (result === false) {
        throw new Error('Custom validation failed');
      }
    }
    
    // Check dependencies
    if (requirements.validation?.dependencies) {
      for (const [field, deps] of Object.entries(requirements.validation.dependencies)) {
        if (field in inputs) {
          for (const dep of deps) {
            if (!(dep in inputs)) {
              throw new Error(`Field '${field}' requires '${dep}' to be present`);
            }
          }
        }
      }
    }
  }
  
  /**
   * Validate value type
   */
  private validateType(value: any, type: DataType | DataType[]): boolean {
    const types = Array.isArray(type) ? type : [type];
    
    for (const t of types) {
      if (t === 'any') return true;
      
      switch (t) {
        case 'string':
        case 'text':
          if (typeof value === 'string') return true;
          break;
        case 'number':
          if (typeof value === 'number') return true;
          break;
        case 'boolean':
          if (typeof value === 'boolean') return true;
          break;
        case 'array':
          if (Array.isArray(value)) return true;
          break;
        case 'object':
        case 'json':
          if (typeof value === 'object' && !Array.isArray(value)) return true;
          break;
        case 'buffer':
          if (Buffer.isBuffer(value)) return true;
          break;
        case 'image':
          // Check for image buffer or base64 string
          if (Buffer.isBuffer(value)) return true;
          if (typeof value === 'string' && value.startsWith('data:image')) return true;
          break;
      }
    }
    
    return false;
  }
}