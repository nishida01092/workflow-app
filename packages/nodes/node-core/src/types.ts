export type NodeType = 'trigger' | 'source' | 'destination' | 'processor' | 'utility';

export type DataType = 'image' | 'text' | 'number' | 'boolean' | 'json' | 'any' | 'string' | 'buffer' | 'object' | 'array';

export type NodeOperationMode = 
  | 'trigger'     // イベントをトリガーとしてワークフローを開始
  | 'input'       // データを取得して次のノードに渡す
  | 'output'      // 前のノードからのデータを保存/送信
  | 'transform'   // データを変換/処理
  | 'passthrough' // データを取得して変換し、次のノードに渡す
  | 'monitor';

export type ActionCategory = 'trigger' | 'query' | 'action' | 'monitor';

/**
 * Node Action Definition
 * Represents a user-facing action that maps to an internal mode
 */
export interface NodeAction {
  // Identification
  id: string;                          // Unique action identifier
  label: string;                       // User-friendly label
  description: string;                 // Brief description
  icon: string;                        // Action icon
  
  // Categorization
  category: ActionCategory;            // Action category
  mode: NodeOperationMode;            // Internal mode (hidden from users)
  
  // Availability rules
  availability: {
    requiresInput: boolean;           // Whether input connection is required
    canBeFirst: boolean;              // Can be the first node in workflow
    canOutput: boolean;               // Can produce output
  };
  
  // Action-specific parameters
  parameters: NodeParameter[];         // Parameters for this action
  
  // Output definition (optional)
  output?: Record<string, any>;       // Output data structure
}

export interface NodePort {
  id: string;
  name: string;
  type: DataType;
  required?: boolean;
  defaultValue?: any;
  description?: string;
}

/**
 * 標準化されたハンドラー構成
 * すべてのノードは必ず2つのハンドラー（input/output）を持つ
 */
export interface StandardNodeHandlers {
  input: {
    id: 'input';
    type: 'target';
    position: 'left';
    maxConnections: number; // Infinity for unlimited
  };
  output: {
    id: 'output';
    type: 'source';
    position: 'right';
    maxConnections: number; // Infinity for unlimited
  };
}

/**
 * ハンドラーの動作設定（モードごと）
 */
export interface HandlerBehavior {
  input: {
    active: boolean;  // このモードで入力を受け付けるか
    dataType?: DataType; // 受け付けるデータタイプ
    multiple?: boolean; // 複数の入力をマージするか
  };
  output: {
    active: boolean;  // このモードで出力を生成するか
    dataType?: DataType; // 出力するデータタイプ
    broadcast?: boolean; // 複数のノードへブロードキャストするか
  };
}

export interface NodeMetadata {
  id: string;
  name: string;
  description: string;
  version: string;
  type: NodeType;
  category: string;
  icon?: string;
  /** @deprecated Use standardized handlers instead */
  inputs: NodePort[];
  /** @deprecated Use standardized handlers instead */
  outputs: NodePort[];
  parameters?: NodeParameter[];
  /** 
   * 標準化されたハンドラー構成
   * すべてのノードは2つのハンドラー（input/output）を持つ
   */
  handlers?: StandardNodeHandlers;
  /** モードごとのハンドラー動作設定 */
  handlerBehavior?: {
    [mode in NodeOperationMode]?: HandlerBehavior;
  };
  /** Retry configuration for the node */
  retryConfig?: NodeRetryConfig;
}

/**
 * Retry configuration for a node
 */
export interface NodeRetryConfig {
  maxAttempts?: number;
  initialDelay?: number;
  maxDelay?: number;
  backoffMultiplier?: number;
  retryableErrors?: string[]; // Error message patterns
  nonRetryableErrors?: string[]; // Error message patterns
  retryableCategories?: Array<'network' | 'rate_limit' | 'auth' | 'validation' | 'server' | 'unknown'>;
}

export interface NodeParameter {
  id: string;
  name: string;
  type: 'string' | 'number' | 'boolean' | 'select' | 'range' | 'object' | 'array';
  defaultValue?: any;
  description?: string;
  options?: Array<{ label: string; value: any }>;
  min?: number;
  max?: number;
  step?: number;
  required?: boolean;
  sensitive?: boolean;
}

export interface PortConfiguration {
  inputs: NodePort[];
  outputs: NodePort[];
}

export interface DynamicNodeMetadata {
  id: string;
  name: string;
  description: string;
  version: string;
  category: string;
  icon?: string;
  
  // Action-based configuration (new)
  actions?: NodeAction[];
  selectedAction?: string;  // Currently selected action ID
  
  // Legacy mode-based configuration (deprecated)
  supportedModes?: NodeOperationMode[];
  defaultMode?: NodeOperationMode;
  /** @deprecated Use actions instead */
  portConfigurations?: {
    [mode in NodeOperationMode]?: PortConfiguration;
  };
  
  // Common parameters for all actions
  commonParameters?: NodeParameter[];
  
  /** @deprecated Use action-specific parameters instead */
  parameterConfigurations?: {
    [mode in NodeOperationMode]?: NodeParameter[];
  };
  
  /** 
   * 標準化されたハンドラー構成（全モード共通）
   * すべてのノードは2つのハンドラー（input/output）を持つ
   */
  handlers?: StandardNodeHandlers;
  
  /** モードごとのハンドラー動作設定 */
  handlerBehavior?: {
    [mode in NodeOperationMode]?: HandlerBehavior;
  };
}

export interface NodeContext {
  workflowId: string;
  executionId: string;
  nodeId: string;
  logger: Logger;
  storage: Storage;
}

export interface Logger {
  debug(message: string, meta?: any): void;
  info(message: string, meta?: any): void;
  warn(message: string, meta?: any): void;
  error(message: string, meta?: any): void;
}

export interface Storage {
  get(key: string): Promise<any>;
  set(key: string, value: any): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface NodeInput {
  [portId: string]: any;
}

export interface NodeOutput {
  [portId: string]: any;
}

export interface NodeExecutionResult {
  outputs: NodeOutput;
  metadata?: Record<string, any>;
  error?: Error;
}

// ============================================
// Data Passing Architecture Types
// ============================================

/**
 * Schema definition for a single field
 */
export interface FieldSchema {
  type: DataType;
  description: string;
  example?: any;
  nullable?: boolean;
  array?: boolean;
}

/**
 * Dynamic field schema for runtime-determined fields
 */
export interface DynamicFieldSchema {
  pattern?: string;
  type: DataType;
  description: string;
}

/**
 * Metadata about node output
 */
export interface OutputMetadata {
  isStreaming?: boolean;
  isPaginated?: boolean;
  maxSize?: number;
  version?: string;
}

/**
 * Schema describing what data a node outputs
 */
export interface NodeOutputSchema {
  staticFields: Record<string, FieldSchema>;
  dynamicFields?: DynamicFieldSchema;
  metadata?: OutputMetadata;
}

/**
 * Requirements for a single input
 */
export interface InputRequirement {
  type: DataType | DataType[];
  description: string;
  from?: 'previous' | 'any' | string; // Can specify specific node ID
  transform?: DataTransform;
}

/**
 * Validation rules for inputs
 */
export interface ValidationRules {
  custom?: (inputs: any) => boolean | string;
  dependencies?: Record<string, string[]>;
  maxSize?: number;
  timeout?: number;
}

/**
 * Requirements for node inputs
 */
export interface NodeInputRequirements {
  required: Record<string, InputRequirement>;
  optional?: Record<string, InputRequirement>;
  validation?: ValidationRules;
}

/**
 * Data binding configuration
 */
export interface DataBinding {
  type: 'static' | 'dynamic' | 'expression';
  static?: { value: any };
  dynamic?: {
    sourceNodeId: string;
    fieldPath: string;
    transform?: DataTransform;
    fallback?: any;
  };
  expression?: {
    code: string;
    inputs: string[];
    sandbox?: boolean;
    timeout?: number;
  };
}

/**
 * Transformation operations
 */
export interface MapTransform {
  from: string;
  to: string;
  converter?: 'toString' | 'toNumber' | 'toBoolean' | 'toJSON' | ((value: any) => any);
}

export interface FilterTransform {
  field: string;
  operator: 'eq' | 'ne' | 'gt' | 'lt' | 'gte' | 'lte' | 'contains' | 'regex';
  value: any;
}

export interface FormatTransform {
  template: string;
  variables: Record<string, string>;
}

export interface ExtractTransform {
  fields: string[];
  flatten?: boolean;
}

export interface CustomTransform {
  function: string;
  async?: boolean;
}

/**
 * Data transformation configuration
 */
export interface DataTransform {
  type: 'map' | 'filter' | 'reduce' | 'format' | 'extract' | 'custom';
  map?: MapTransform;
  filter?: FilterTransform;
  format?: FormatTransform;
  extract?: ExtractTransform;
  custom?: CustomTransform;
}

/**
 * Source node context in a connection
 */
export interface SourceContext {
  nodeId: string;
  nodeType: string;
  outputSchema: NodeOutputSchema;
  currentData?: any;
  lastExecutionTime?: Date;
}

/**
 * Target node context in a connection
 */
export interface TargetContext {
  nodeId: string;
  nodeType: string;
  inputRequirements: NodeInputRequirements;
  currentParameters?: Record<string, any>;
}

/**
 * Connection metadata
 */
export interface ConnectionMetadata {
  id: string;
  sourceHandle: string;
  targetHandle: string;
  dataTransform?: DataTransform;
  created: Date;
  validated?: boolean;
}

/**
 * Complete connection context
 */
export interface ConnectionContext {
  source: SourceContext;
  target: TargetContext;
  connection: ConnectionMetadata;
}

/**
 * Validation result for data flow
 */
export interface ValidationResult {
  nodeId: string;
  parameterId?: string;
  error: string;
  severity: 'error' | 'warning' | 'info';
}
