# workflow-app Architecture Overview

## System Architecture

workflow-app follows a cloud-native architecture optimized for Google Cloud Platform:

```mermaid
graph TB
    subgraph "Frontend"
        WEB[React SPA<br/>Cloud CDN]
    end
    
    subgraph "API Layer (Cloud Run)"
        API[Hono API Server]
    end
    
    subgraph "Processing Layer (Cloud Run)"
        WORKER[Worker Service]
    end
    
    subgraph "Messaging"
        PUBSUB[Cloud Pub/Sub]
    end
    
    subgraph "Data Layer"
        PGSQL[Cloud SQL<br/>PostgreSQL 15]
        GCS[Cloud Storage]
    end
    
    subgraph "External"
        WEBHOOK[Webhook Sources]
        OUTPUT[Output Destinations]
    end
    
    WEB <--> API
    WEBHOOK --> API
    API --> PUBSUB
    API <--> PGSQL
    PUBSUB --> WORKER
    WORKER --> OUTPUT
    WORKER <--> GCS
    WORKER <--> PGSQL
```

## Core Components

### 1. Frontend (React SPA)

- **Purpose**: Visual workflow editor and management interface
- **Key Technologies**: React 19, React Flow, Zustand, Tailwind CSS
- **Responsibilities**:
  - Workflow design and visualization
  - Node configuration UI
  - Real-time execution monitoring
  - User interactions

### 2. API Server (Hono)

- **Purpose**: RESTful API for all operations
- **Key Technologies**: Hono, TypeSpec, Zod
- **Responsibilities**:
  - Workflow CRUD operations
  - Webhook endpoints
  - Authentication (future)
  - Request validation
  - API documentation

### 3. Worker Service

- **Purpose**: Asynchronous job processing
- **Key Technologies**: Cloud Pub/Sub, Sharp, Node.js
- **Deployment**: Cloud Run (auto-scaling)
- **Responsibilities**:
  - Image processing execution
  - Workflow orchestration
  - Error handling with intelligent retry mechanism
  - Resource management
  - Cloud Storage integration

#### Error Retry Mechanism
- **Automatic Error Classification**: Categorizes errors as retryable or non-retryable
- **Exponential Backoff**: Progressive delay between retry attempts
- **Service-specific Handling**: Custom retry strategies for each external service
- **Retry Tracking**: Database persistence of retry attempts and errors
- **Dead Letter Queue**: Failed jobs after max retries

### 4. Data Storage

#### Cloud SQL PostgreSQL (Primary Database)
- Workflow definitions
- Execution history
- Node configurations
- User data
- Job tracking

#### Cloud Storage (File Storage)
- Processed images
- Temporary files
- Upload storage
- Static assets

#### Cloud Pub/Sub (Messaging)
- Asynchronous job processing
- Event-driven communication
- Workflow triggers
- System events
- **Retry Configuration**:
  - Automatic retry with exponential backoff
  - Dead Letter Queue for failed messages
  - 10-minute acknowledgment deadline for long-running jobs

## Data Flow

### Simplified File Upload Flow (New)

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as API Server
    participant G as Google Drive
    participant D as Database
    
    B->>A: POST /workflow-execution/:id/execute
    Note over B,A: Multipart file upload
    A->>D: Create execution record
    A->>G: Stream file directly
    Note over A,G: Direct streaming transfer
    G-->>A: Upload confirmation
    A->>D: Update execution status
    A-->>B: Success response
```

### Traditional Workflow Execution Flow (Complex Processing)

```mermaid
sequenceDiagram
    participant E as External Service
    participant A as API Server
    participant Q as Queue (Pub/Sub)
    participant W as Worker
    participant D as Database
    participant O as Output Service
    
    E->>A: POST /webhooks/:workflowId
    A->>D: Load workflow
    A->>Q: Create job
    A-->>E: 202 Accepted
    
    W->>Q: Poll for jobs
    Q-->>W: Job data
    W->>W: Process image
    W->>D: Update execution status
    W->>O: Send result
    W->>Q: Complete job
```

## Node Architecture

### Node Package Structure

Each processing node is a separate package with:

```
packages/nodes/resize/
├── src/
│   ├── index.ts        # Node implementation
│   ├── schema.ts       # Configuration schema
│   └── types.ts        # Type definitions
├── tests/
│   └── index.test.ts   # Unit tests
├── package.json
└── README.md
```

### Node Interface

```typescript
interface Node {
  id: string;
  name: string;
  description: string;
  version: string;
  type: NodeType; // 'trigger' | 'source' | 'destination' | 'processor' | 'utility'
  category: string;
  
  // Standardized connection handlers - ALL nodes have exactly 2 handlers
  handlers: {
    input: {
      id: 'input';
      type: 'target';
      position: 'left';
      maxConnections: Infinity; // Can receive from multiple sources
    };
    output: {
      id: 'output';
      type: 'source';
      position: 'right';
      maxConnections: Infinity; // Can send to multiple targets
    };
  };
  
  // Node parameters with data binding support
  parameters: NodeParameter[];
  
  // Output schema for data discovery
  getOutputSchema(): NodeOutputSchema;
  
  // Input requirements for validation
  getInputRequirements(): NodeInputRequirements;
  
  // Processing function with data passing
  execute(inputs: NodeInput, context: NodeContext): Promise<NodeExecutionResult>;
  
  // Validation
  validate(inputs: NodeInput, context: NodeContext): Promise<void>;
}
```

### Node Connection Architecture

- **Unified Handler Model**: Every node has exactly 2 connection handlers (input and output)
- **Multiple Connections**: Each handler can connect to/from multiple nodes
- **Data Flow**: Unidirectional flow from output handlers to input handlers
- **Branching**: One output can connect to multiple inputs (data distribution)
- **Merging**: One input can receive from multiple outputs (data aggregation)
- **Data Passing**: Connected nodes can pass data dynamically (see [Node Data Passing Architecture](./node-data-passing.md))

### Enhanced Data Passing Features

The node system now supports advanced data passing capabilities that enable sophisticated workflow automation:

#### Core Features

1. **Three Binding Modes**:
   - **Static**: Fixed values configured at design time
   - **Dynamic**: Values from connected upstream nodes using dot notation paths
   - **Expression**: JavaScript expressions for complex calculations and transformations

2. **Data Discovery System**:
   - Automatic detection of connected upstream nodes
   - Real-time field exploration with hierarchical browsing
   - Sample data generation for preview and testing
   - Type information display for all available fields

3. **Visual Configuration Interface**:
   - Intuitive Data Selector component with tab-based mode selection
   - Search functionality for finding specific fields
   - Live preview of data transformations
   - Visual indicators for binding types and states

4. **Smart Adaptation**:
   - UI automatically adapts based on node connectivity
   - Type-specific input controls (text, number, boolean, select)
   - Fallback to simple inputs when no nodes are connected

#### Implementation Components

- **DataSelector Component** (`apps/web/src/components/workflow-editor/DataSelector.tsx`)
  - Full-featured UI for configuring data bindings
  - Supports all three binding modes with visual feedback
  
- **NodeConfigPanel Integration** (`apps/web/src/components/workflow-editor/NodeConfigPanel.tsx`)
  - Automatic edge detection and node discovery
  - Parameter-level binding configuration
  
- **Workflow Store** (`apps/web/src/stores/workflowStore.ts`)
  - Centralized state management for data bindings
  - Persistence and retrieval of binding configurations

For detailed information, see:
- [Node Data Passing Architecture](./node-data-passing.md) - Complete design and implementation documentation
- [Workflow Editor Specification](../specs/workflow-editor-specification.md) - UI/UX specifications

### Node Categories

- **Triggers**: Start workflows (WebhookTrigger, ScheduleTrigger)
- **Sources**: Fetch data (GoogleDriveDownload, S3Get)
- **Destinations**: Save data (GoogleDriveUpload, S3Put)
- **Processors**: Transform data (ImageResize, TextExtract)
- **Utilities**: Helper functions (Logger, Delay)

## Security Architecture

### Current Implementation
- Input validation at all layers
- Rate limiting on endpoints
- Webhook token validation
- Resource limits (memory, timeout)

### Future Enhancements
- OAuth2 authentication
- Role-based access control
- API key management
- Audit logging

## Scalability Design

### Horizontal Scaling
- Stateless API servers
- Multiple worker instances
- Horizontal scaling ready
- Load balancer ready

### Performance Optimizations
- In-memory image processing
- Stream-based operations
- Connection pooling
- Efficient job queuing

## Deployment Architecture

### Development
- Docker Compose setup
- Hot reload support
- Local service emulation

### Production (Future)
- Kubernetes deployment
- Auto-scaling policies
- Health checks and monitoring
- Blue-green deployments

## Monitoring & Observability

### Metrics
- Prometheus-compatible metrics
- Custom business metrics
- Performance tracking

### Logging
- Structured JSON logging
- Log aggregation ready
- Error tracking integration

### Health Checks
- Service health endpoints
- Dependency checks
- Readiness probes

## Technology Decisions

### Why These Technologies?

**Hono**: Lightweight, fast, and modern web framework
- Excellent TypeScript support
- Built for edge computing
- Minimal overhead

**Sharp**: High-performance image processing
- Built on libvips
- Streaming support
- Memory efficient

**Cloud Pub/Sub**: Message queue
- Managed service reliability
- Advanced features (priorities, retries)
- Good monitoring tools

**SQLite**: Simple, fast, embedded database
- No separate server needed
- ACID compliant
- Perfect for MVP

**React Flow**: Proven workflow visualization
- Extensive features
- Good performance
- Active community

## Future Architecture Considerations

### Phase 1: Authentication & Multi-tenancy
- JWT-based authentication
- Tenant isolation
- Permission system

### Phase 2: Advanced Processing
- GPU acceleration support
- Distributed processing
- Custom node SDK

### Phase 3: Enterprise Features
- High availability setup
- Disaster recovery
- Compliance features