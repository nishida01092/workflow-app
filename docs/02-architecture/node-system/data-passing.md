# Node Data Passing Architecture

## Overview

This document describes the complete architecture and implementation specification for passing data between connected nodes in the workflow-app workflow system. The system enables destination nodes to dynamically receive and utilize data from their connected source nodes, allowing for powerful data-driven configurations and transformations.

## Core Concepts

### 1. Data Flow Model

The enhanced data passing system operates on three levels:

1. **Design-Time Data Discovery**: Nodes can expose their output schema and available fields
2. **Configuration-Time Data Binding**: Users can bind node parameters to data from connected nodes
3. **Runtime Data Passing**: Actual data flows between nodes during workflow execution

### 2. Node Data Interfaces

#### Output Schema Declaration

Each node declares what data it provides through an output schema:

```typescript
interface NodeOutputSchema {
  // Static fields that are always available
  staticFields: {
    [fieldName: string]: {
      type: DataType;
      description: string;
      example?: any;
      nullable?: boolean;
      array?: boolean;
    };
  };
  
  // Dynamic fields that depend on runtime data
  dynamicFields?: {
    pattern?: string; // Regex pattern for field names
    type: DataType;
    description: string;
  };
  
  // Metadata about the output
  metadata?: {
    isStreaming?: boolean;
    isPaginated?: boolean;
    maxSize?: number;
    version?: string;
  };
}
```

#### Input Requirements Declaration

Nodes declare what inputs they can accept:

```typescript
interface NodeInputRequirements {
  // Required inputs that must be provided
  required: {
    [paramName: string]: {
      type: DataType | DataType[];
      description: string;
      from?: 'previous' | 'any' | string; // Source specification
      transform?: DataTransform;
    };
  };
  
  // Optional inputs
  optional?: {
    [paramName: string]: InputRequirement;
  };
  
  // Validation rules for inputs
  validation?: {
    rules: ValidationRule[];
    errorHandling: 'strict' | 'lenient';
  };
}
```

### 3. Data Type System

```typescript
enum DataType {
  STRING = 'string',
  NUMBER = 'number',
  BOOLEAN = 'boolean',
  OBJECT = 'object',
  ARRAY = 'array',
  BINARY = 'binary',
  IMAGE = 'image',
  JSON = 'json',
  ANY = 'any'
}

interface DataTransform {
  type: 'template' | 'jsonpath' | 'javascript' | 'regex';
  expression: string;
  fallback?: any;
}
```

## Implementation Architecture

### 1. Core Components

#### Node Base Class Enhancement

```typescript
abstract class BaseNode {
  abstract getOutputSchema(): NodeOutputSchema;
  abstract getInputRequirements(): NodeInputRequirements;
  
  // New method for runtime data provision
  async provideOutputData(context: ExecutionContext): Promise<NodeOutput> {
    const result = await this.execute(context);
    return {
      data: result,
      schema: this.getOutputSchema(),
      timestamp: Date.now()
    };
  }
  
  // New method for receiving input data
  async receiveInputData(
    inputs: Map<string, NodeOutput>,
    requirements: NodeInputRequirements
  ): Promise<ProcessedInputs> {
    return this.processInputs(inputs, requirements);
  }
}
```

#### Data Resolver Service

```typescript
class DataResolver {
  // Resolve data references at runtime
  async resolveDataReference(
    reference: DataReference,
    availableOutputs: Map<string, NodeOutput>
  ): Promise<any> {
    const sourceOutput = availableOutputs.get(reference.nodeId);
    if (!sourceOutput) {
      throw new Error(`No output available from node: ${reference.nodeId}`);
    }
    
    return this.extractValue(sourceOutput.data, reference.path);
  }
  
  // Extract value using JSONPath or dot notation
  private extractValue(data: any, path: string): any {
    // Implementation of path-based data extraction
  }
}
```

### 2. UI Components

#### Data Selector Component

```typescript
interface DataSelectorProps {
  nodeId: string;
  parameterName: string;
  currentValue: any;
  availableNodes: NodeConnection[];
  onDataBind: (binding: DataBinding) => void;
}

const DataSelector: React.FC<DataSelectorProps> = ({
  nodeId,
  parameterName,
  availableNodes,
  onDataBind
}) => {
  // Component implementation for selecting data from connected nodes
};
```

#### Visual Data Flow Indicators

```typescript
interface DataFlowIndicatorProps {
  sourceNode: string;
  targetNode: string;
  dataType: DataType;
  isActive: boolean;
}

const DataFlowIndicator: React.FC<DataFlowIndicatorProps> = ({
  sourceNode,
  targetNode,
  dataType,
  isActive
}) => {
  // Visual representation of data flow between nodes
};
```

## Example Implementations

### 1. Image Processing Node with Data Passing

```typescript
class ResizeImageNode extends BaseNode {
  getOutputSchema(): NodeOutputSchema {
    return {
      staticFields: {
        imageUrl: {
          type: DataType.STRING,
          description: 'URL of the resized image'
        },
        width: {
          type: DataType.NUMBER,
          description: 'Width of the resized image'
        },
        height: {
          type: DataType.NUMBER,
          description: 'Height of the resized image'
        },
        format: {
          type: DataType.STRING,
          description: 'Format of the resized image'
        }
      }
    };
  }
  
  getInputRequirements(): NodeInputRequirements {
    return {
      required: {
        imageUrl: {
          type: DataType.STRING,
          description: 'Image URL to resize',
          from: 'previous'
        },
        width: {
          type: DataType.NUMBER,
          description: 'Target width'
        },
        height: {
          type: DataType.NUMBER,
          description: 'Target height'
        }
      }
    };
  }
}
```

### 2. Dynamic Configuration Example

```typescript
// Webhook node that uses data from previous nodes
class WebhookNode extends BaseNode {
  getInputRequirements(): NodeInputRequirements {
    return {
      required: {
        url: {
          type: DataType.STRING,
          description: 'Webhook URL'
        },
        payload: {
          type: DataType.OBJECT,
          description: 'Data to send',
          from: 'any', // Can receive from any connected node
          transform: {
            type: 'template',
            expression: '{ "image": "{{imageUrl}}", "metadata": {{metadata}} }'
          }
        }
      }
    };
  }
}
```

## Runtime Execution Flow

### 1. Workflow Execution with Data Passing

```typescript
class WorkflowExecutor {
  private dataResolver: DataResolver;
  private nodeOutputs: Map<string, NodeOutput>;
  
  async executeNode(
    node: Node,
    connections: Connection[]
  ): Promise<NodeOutput> {
    // 1. Gather outputs from connected source nodes
    const sourceOutputs = await this.gatherSourceOutputs(node, connections);
    
    // 2. Resolve input data based on node requirements
    const resolvedInputs = await this.resolveInputs(
      node.getInputRequirements(),
      sourceOutputs
    );
    
    // 3. Execute node with resolved inputs
    const output = await node.execute({
      inputs: resolvedInputs,
      context: this.context
    });
    
    // 4. Store output for downstream nodes
    this.nodeOutputs.set(node.id, output);
    
    return output;
  }
}
```

### 2. Data Validation and Error Handling

```typescript
class DataValidator {
  validateInput(
    value: any,
    requirement: InputRequirement
  ): ValidationResult {
    // Type checking
    if (!this.checkType(value, requirement.type)) {
      return {
        valid: false,
        error: `Type mismatch: expected ${requirement.type}`
      };
    }
    
    // Custom validation rules
    if (requirement.validation) {
      return this.runValidationRules(value, requirement.validation);
    }
    
    return { valid: true };
  }
}
```

## API Endpoints

### 1. Schema Discovery

```http
GET /api/nodes/{nodeId}/output-schema
```

Returns the output schema for a specific node type.

### 2. Data Preview

```http
POST /api/workflows/{workflowId}/preview-data
```

Previews data that would be passed between nodes without executing the workflow.

### 3. Data Binding Configuration

```http
PUT /api/workflows/{workflowId}/nodes/{nodeId}/bindings
```

Updates data bindings for a specific node in a workflow.

## Security Considerations

### 1. Data Access Control

- Implement field-level permissions for sensitive data
- Validate all data transformations in a sandboxed environment
- Audit trail for data access and modifications

### 2. Data Sanitization

- Sanitize all data before passing between nodes
- Prevent injection attacks in template expressions
- Validate data size limits to prevent memory issues

## Performance Optimization

### 1. Caching Strategy

- Cache node output schemas for faster UI rendering
- Implement smart caching for frequently accessed data
- Use lazy loading for large datasets

### 2. Data Streaming

- Support streaming for large data transfers
- Implement chunked processing for memory efficiency
- Use backpressure mechanisms to prevent overload

## Migration Path

### 1. Backward Compatibility

- Existing workflows continue to function without data passing
- Gradual migration path for existing nodes
- Feature flags for enabling new capabilities

### 2. Version Management

- Schema versioning for output formats
- Compatibility matrix for node versions
- Automatic migration tools for workflow updates

## Testing Strategy

### 1. Unit Tests

- Test data extraction and transformation logic
- Validate schema generation for all node types
- Test error handling in data resolution

### 2. Integration Tests

- End-to-end workflow execution with data passing
- Cross-node data compatibility testing
- Performance testing with large datasets

### 3. UI Testing

- Test data selector component interactions
- Validate visual data flow indicators
- Test real-time data preview functionality

## Future Enhancements

### 1. Advanced Features

- Machine learning-based data mapping suggestions
- Visual data transformation builder
- Real-time collaborative data flow editing

### 2. Ecosystem Integration

- Support for external data sources
- Plugin system for custom data transformers
- Integration with popular data formats and protocols

## Conclusion

The node data passing architecture provides a powerful and flexible system for building complex workflows with dynamic data flow. By enabling nodes to expose their outputs and consume inputs from other nodes, we create a more intuitive and powerful workflow system that can handle sophisticated data processing scenarios.