# Node Documentation

Complete documentation for the workflow-app node system, including specifications and implementation guides.

## 📚 Contents

### Core Documentation
- **[Implementation Plan](implementation-plan.md)** - Node development roadmap and guidelines

### Node Specifications
- **[Cloudinary Node](specs/cloudinary.md)** - Cloud image management integration
- **[Google Drive Node](specs/google-drive.md)** - Google Drive storage integration
- **[User Files Node](specs/user-files.md)** - Browser file upload/download operations
- **[OpenAI Node](specs/openai.md)** - AI-powered image operations
- **[Slack Node](specs/slack.md)** - Slack messaging integration
- **[Webhook Node](specs/webhook.md)** - HTTP webhook integration

## 🎯 Node System Overview

Nodes are the building blocks of workflow-app workflows. Each node represents a specific operation or integration that can process, transform, or route data.

### Node Categories

#### 📥 Input Nodes
- **Image Input**: Load images from URLs
- **File Upload**: Direct file uploads
- **API Fetch**: Retrieve from APIs
- **Database Query**: Fetch from databases

#### 🔧 Processing Nodes
- **Resize**: Change image dimensions
- **Crop**: Extract image regions
- **Rotate**: Image rotation
- **Filter**: Apply visual filters
- **Optimize**: Compress and optimize
- **Convert**: Format conversion

#### 🤖 AI Nodes
- **Background Removal**: AI-powered background removal
- **Object Detection**: Identify objects in images
- **Face Detection**: Detect and analyze faces
- **Image Enhancement**: AI upscaling and enhancement
- **Style Transfer**: Apply artistic styles

#### 📤 Output Nodes
- **Cloud Storage**: Save to S3, GCS, etc.
- **CDN Upload**: Distribute via CDN
- **API Push**: Send to external APIs
- **Database Save**: Store metadata
- **Notification**: Send alerts

#### 🔄 Control Flow
- **Conditional**: If/else branching
- **Loop**: Iterate over collections
- **Merge**: Combine multiple streams
- **Split**: Divide into multiple paths
- **Delay**: Add timing delays

## 🏗️ Node Architecture

### Base Node Structure

```typescript
interface Node {
  // Metadata
  id: string;
  type: string;
  name: string;
  version: string;
  
  // Configuration
  config: NodeConfig;
  inputs: NodeInput[];
  outputs: NodeOutput[];
  
  // Execution
  execute(context: ExecutionContext): Promise<NodeResult>;
  validate(config: NodeConfig): ValidationResult;
  
  // Schema
  getConfigSchema(): JSONSchema;
  getOutputSchema(): OutputSchema;
  getInputRequirements(): InputRequirements;
}
```

### Node Lifecycle

```
1. Initialize → 2. Configure → 3. Validate → 4. Execute → 5. Output
      ↓              ↓             ↓            ↓           ↓
  [Load Node]   [Set Params]  [Check Valid] [Process]  [Pass Data]
```

## 🛠️ Creating Custom Nodes

### Step 1: Setup Package

```bash
# Create node package
mkdir packages/nodes/my-custom-node
cd packages/nodes/my-custom-node
pnpm init
```

### Step 2: Implement Node

```typescript
import { BaseNode, NodeConfig, NodeResult } from '@workflow-app/node-core';

export class MyCustomNode extends BaseNode {
  static type = 'my-custom-node';
  static displayName = 'My Custom Node';
  static description = 'Description of what this node does';
  static category = 'processing';
  
  async execute(context: ExecutionContext): Promise<NodeResult> {
    const { input, config } = context;
    
    // Your node logic here
    const result = await this.processInput(input, config);
    
    return {
      success: true,
      output: result,
      metadata: {
        processingTime: Date.now() - context.startTime
      }
    };
  }
  
  getConfigSchema(): JSONSchema {
    return {
      type: 'object',
      properties: {
        option1: {
          type: 'string',
          title: 'Option 1',
          description: 'Description of option 1'
        },
        option2: {
          type: 'number',
          title: 'Option 2',
          default: 100
        }
      },
      required: ['option1']
    };
  }
}
```

### Step 3: Add Tests

```typescript
describe('MyCustomNode', () => {
  let node: MyCustomNode;
  
  beforeEach(() => {
    node = new MyCustomNode();
  });
  
  it('should process input correctly', async () => {
    const context = createMockContext({
      input: testInput,
      config: { option1: 'value1', option2: 200 }
    });
    
    const result = await node.execute(context);
    
    expect(result.success).toBe(true);
    expect(result.output).toMatchSnapshot();
  });
  
  it('should validate configuration', () => {
    const validation = node.validate({
      option1: 'value1'
    });
    
    expect(validation.valid).toBe(true);
  });
});
```

### Step 4: Register Node

```typescript
// packages/nodes/index.ts
import { MyCustomNode } from './my-custom-node';
import { NodeRegistry } from '@workflow-app/node-core';

NodeRegistry.register(MyCustomNode);
```

## 📊 Node Configuration

### Static Configuration

```json
{
  "type": "resize",
  "config": {
    "width": 800,
    "height": 600,
    "fit": "cover",
    "quality": 85
  }
}
```

### Dynamic Configuration

```json
{
  "type": "resize",
  "config": {
    "width": "{{previousNode.output.recommendedWidth}}",
    "height": "{{previousNode.output.recommendedHeight}}",
    "fit": "cover",
    "quality": 85
  }
}
```

### Conditional Configuration

```json
{
  "type": "optimize",
  "config": {
    "quality": {
      "$if": "{{input.fileSize > 1000000}}",
      "$then": 70,
      "$else": 90
    }
  }
}
```

## 🔄 Data Flow

### Input/Output Contract

```typescript
// Node A output
{
  imageUrl: "https://cdn.example.com/image.jpg",
  width: 1920,
  height: 1080,
  format: "jpeg",
  fileSize: 245000
}

// Node B can reference Node A's output
{
  type: "webhook",
  config: {
    url: "https://api.example.com/notify",
    payload: {
      image: "{{nodeA.output.imageUrl}}",
      dimensions: {
        width: "{{nodeA.output.width}}",
        height: "{{nodeA.output.height}}"
      }
    }
  }
}
```

## 🧪 Testing Nodes

### Unit Testing

```typescript
// Test individual node logic
it('should resize image correctly', async () => {
  const node = new ResizeNode();
  const result = await node.execute({
    input: mockImage,
    config: { width: 800, height: 600 }
  });
  expect(result.output.width).toBe(800);
});
```

### Integration Testing

```typescript
// Test node in workflow context
it('should work in workflow', async () => {
  const workflow = new Workflow([
    new ImageInputNode(),
    new ResizeNode(),
    new OptimizeNode()
  ]);
  
  const result = await workflow.execute();
  expect(result.success).toBe(true);
});
```

## 📈 Performance Guidelines

### Best Practices

1. **Async Operations**: Use async/await for I/O operations
2. **Streaming**: Support streaming for large files
3. **Caching**: Cache expensive computations
4. **Validation**: Validate inputs early
5. **Error Handling**: Provide clear error messages
6. **Logging**: Log important operations
7. **Metrics**: Track performance metrics

### Resource Limits

| Resource | Limit | Notes |
|----------|-------|-------|
| **Execution Time** | 30 seconds | Per node execution |
| **Memory** | 512 MB | Per node instance |
| **File Size** | 100 MB | Input/output files |
| **Concurrent Executions** | 10 | Per workflow |

## 🔒 Security Considerations

### Input Validation
- Sanitize all inputs
- Validate file types
- Check file sizes
- Verify URLs

### Secret Management
- Never hardcode secrets
- Use environment variables
- Implement secret rotation
- Audit access logs

### Network Security
- Use HTTPS for external calls
- Implement timeouts
- Rate limiting
- IP whitelisting

## 📚 Node Development Resources

### Documentation
- [Node API Reference](../09-api/reference.md)
- [TypeScript Guide](https://www.typescriptlang.org/docs/)
- [Testing Best Practices](../03-development/testing/test-strategy.md)

### Examples
- [Sample Nodes](https://github.com/workflow-app/workflow-app/tree/main/packages/nodes)
- [Community Nodes](https://github.com/workflow-app/community-nodes)

### Support
- [Discord Community](https://discord.gg/workflow-app)
- [GitHub Discussions](https://github.com/workflow-app/workflow-app/discussions)
- [Stack Overflow](https://stackoverflow.com/questions/tagged/workflow-app)

---

For specific node implementations, see the specifications in the `specs/` directory.