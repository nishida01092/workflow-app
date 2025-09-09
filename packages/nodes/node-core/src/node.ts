import type {
  NodeContext,
  NodeExecutionResult,
  NodeInput,
  NodeMetadata,
  NodeParameter,
  NodeOperationMode,
  DynamicNodeMetadata,
  PortConfiguration,
} from './types';

export abstract class BaseNode {
  protected metadata: NodeMetadata;
  protected parameters: Record<string, any> = {};

  constructor(metadata: NodeMetadata) {
    this.metadata = metadata;
    this.initializeParameters();
  }

  private initializeParameters(): void {
    if (this.metadata.parameters) {
      for (const param of this.metadata.parameters) {
        if (param.defaultValue !== undefined) {
          this.parameters[param.id] = param.defaultValue;
        }
      }
    }
  }

  getMetadata(): NodeMetadata {
    return this.metadata;
  }

  setParameter(key: string, value: any): void {
    const param = this.metadata.parameters?.find((p) => p.id === key);
    if (!param) {
      throw new Error(`Parameter ${key} not found`);
    }
    this.validateParameter(param, value);
    this.parameters[key] = value;
  }

  getParameter(key: string): any {
    return this.parameters[key];
  }

  private validateParameter(param: NodeParameter, value: any): void {
    if (param.required && value === undefined) {
      throw new Error(`Parameter ${param.id} is required`);
    }

    switch (param.type) {
      case 'number':
      case 'range':
        if (value !== undefined && typeof value !== 'number') {
          throw new Error(`Parameter ${param.id} must be a number`);
        }
        if (param.min !== undefined && value < param.min) {
          throw new Error(`Parameter ${param.id} must be >= ${param.min}`);
        }
        if (param.max !== undefined && value > param.max) {
          throw new Error(`Parameter ${param.id} must be <= ${param.max}`);
        }
        break;
      case 'boolean':
        if (value !== undefined && typeof value !== 'boolean') {
          throw new Error(`Parameter ${param.id} must be a boolean`);
        }
        break;
      case 'select':
        if (value !== undefined && param.options) {
          const validValues = param.options.map((opt) => opt.value);
          if (!validValues.includes(value)) {
            throw new Error(`Parameter ${param.id} must be one of: ${validValues.join(', ')}`);
          }
        }
        break;
    }
  }

  async validate(inputs: NodeInput, _context: NodeContext): Promise<void> {
    for (const input of this.metadata.inputs) {
      if (input.required && !(input.id in inputs)) {
        throw new Error(`Required input '${input.id}' is missing`);
      }
    }
  }

  abstract execute(inputs: NodeInput, context: NodeContext): Promise<NodeExecutionResult>;
}

export abstract class BaseUnifiedNode {
  protected metadata: DynamicNodeMetadata;
  protected currentMode: NodeOperationMode;
  protected parameters: Record<string, any> = {};

  constructor(metadata: DynamicNodeMetadata) {
    this.metadata = metadata;
    this.currentMode = metadata.defaultMode || 'transform'; // Default to transform mode if not specified
    this.initializeParameters();
  }

  private initializeParameters(): void {
    // Initialize common parameters
    if (this.metadata.commonParameters) {
      for (const param of this.metadata.commonParameters) {
        if (param.defaultValue !== undefined) {
          this.parameters[param.id] = param.defaultValue;
        }
      }
    }

    // Initialize mode-specific parameters
    if (this.metadata.parameterConfigurations) {
      const modeParams = this.metadata.parameterConfigurations[this.currentMode];
      if (modeParams) {
        for (const param of modeParams) {
          if (param.defaultValue !== undefined) {
            this.parameters[param.id] = param.defaultValue;
          }
        }
      }
    }
  }

  getMetadata(): DynamicNodeMetadata {
    return this.metadata;
  }

  setMode(mode: NodeOperationMode): void {
    if (!this.isModeSupported(mode)) {
      throw new Error(`Mode ${mode} is not supported by this node`);
    }
    this.currentMode = mode;
    this.reconfigurePorts();
  }

  getMode(): NodeOperationMode {
    return this.currentMode;
  }

  isModeSupported(mode: NodeOperationMode): boolean {
    return this.metadata.supportedModes?.includes(mode) || false;
  }

  protected reconfigurePorts(): void {
    // This method can be overridden by subclasses if needed
    // The actual port configuration is determined by metadata.portConfigurations[currentMode]
  }

  getCurrentPortConfiguration(): PortConfiguration | undefined {
    return this.metadata.portConfigurations?.[this.currentMode];
  }

  setParameter(key: string, value: any): void {
    // Check common parameters first
    const commonParam = this.metadata.commonParameters?.find((p) => p.id === key);
    if (commonParam) {
      this.validateParameter(commonParam, value);
      this.parameters[key] = value;
      return;
    }

    // Check mode-specific parameters
    const modeParams = this.metadata.parameterConfigurations?.[this.currentMode];
    const modeParam = modeParams?.find((p) => p.id === key);
    if (modeParam) {
      this.validateParameter(modeParam, value);
      this.parameters[key] = value;
      return;
    }

    throw new Error(`Parameter ${key} not found`);
  }

  getParameter(key: string): any {
    return this.parameters[key];
  }

  private validateParameter(param: NodeParameter, value: any): void {
    if (param.required && value === undefined) {
      throw new Error(`Parameter ${param.id} is required`);
    }

    switch (param.type) {
      case 'number':
      case 'range':
        if (value !== undefined && typeof value !== 'number') {
          throw new Error(`Parameter ${param.id} must be a number`);
        }
        if (param.min !== undefined && value < param.min) {
          throw new Error(`Parameter ${param.id} must be >= ${param.min}`);
        }
        if (param.max !== undefined && value > param.max) {
          throw new Error(`Parameter ${param.id} must be <= ${param.max}`);
        }
        break;
      case 'boolean':
        if (value !== undefined && typeof value !== 'boolean') {
          throw new Error(`Parameter ${param.id} must be a boolean`);
        }
        break;
      case 'select':
        if (value !== undefined && param.options) {
          const validValues = param.options.map((opt) => opt.value);
          if (!validValues.includes(value)) {
            throw new Error(`Parameter ${param.id} must be one of: ${validValues.join(', ')}`);
          }
        }
        break;
    }
  }

  async validate(inputs: NodeInput, _context: NodeContext): Promise<void> {
    const portConfig = this.getCurrentPortConfiguration();
    if (!portConfig) {
      throw new Error(`No port configuration for mode ${this.currentMode}`);
    }

    for (const input of portConfig.inputs) {
      if (input.required && !(input.id in inputs)) {
        throw new Error(`Required input '${input.id}' is missing`);
      }
    }
  }

  async execute(inputs: NodeInput, context: NodeContext): Promise<NodeExecutionResult> {
    await this.validate(inputs, context);
    
    switch (this.currentMode) {
      case 'trigger':
        return this.executeTrigger(inputs, context);
      case 'input':
        return this.executeInput(inputs, context);
      case 'output':
        return this.executeOutput(inputs, context);
      case 'transform':
        return this.executeTransform(inputs, context);
      case 'monitor':
        return this.executeMonitor(inputs, context);
      case 'passthrough':
        return this.executePassthrough(inputs, context);
      default:
        throw new Error(`Unsupported mode: ${this.currentMode}`);
    }
  }

  // Abstract methods that must be implemented by subclasses
  protected abstract executeTrigger(inputs: NodeInput, context: NodeContext): Promise<NodeExecutionResult>;
  protected abstract executeInput(inputs: NodeInput, context: NodeContext): Promise<NodeExecutionResult>;
  protected abstract executeOutput(inputs: NodeInput, context: NodeContext): Promise<NodeExecutionResult>;
  protected abstract executeTransform(inputs: NodeInput, context: NodeContext): Promise<NodeExecutionResult>;
  
  // Optional methods with default implementations
  protected async executeMonitor(_inputs: NodeInput, context: NodeContext): Promise<NodeExecutionResult> {
    throw new Error(`Monitor mode not implemented for node ${context.nodeId}`);
  }
  
  protected async executePassthrough(_inputs: NodeInput, context: NodeContext): Promise<NodeExecutionResult> {
    throw new Error(`Passthrough mode not implemented for node ${context.nodeId}`);
  }
}
