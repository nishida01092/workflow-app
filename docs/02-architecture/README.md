# Architecture Documentation

Comprehensive architecture documentation for the workflow-app platform, covering system design, patterns, and technical decisions.

## 📚 Contents

### Core Architecture

- **[System Overview](system-overview.md)** - High-level cloud-native architecture on GCP
- **[Clean Architecture](clean-architecture.md)** - API layer Clean Architecture implementation
- **[Error Handling](error-handling.md)** - Structured error handling and logging patterns

### Node System

- **[Data Passing](node-system/data-passing.md)** - Complete node data passing architecture
- **[Generic UI System](node-system/generic-ui-system.md)** - Dynamic node UI generation system
- **[Unified Design](node-system/unified-design.md)** - Unified node design patterns and interfaces

### Architecture Decisions

- **[Technology Stack](decisions/001-technology-stack.md)** - Technology choices and rationale

## 🏗️ System Architecture

### High-Level Overview

```
┌─────────────────────────────────────────────────────────┐
│                     Client Layer                         │
│  ┌─────────────┐  ┌──────────────┐  ┌──────────────┐  │
│  │   Web App   │  │  Mobile App  │  │   CLI Tool   │  │
│  └─────────────┘  └──────────────┘  └──────────────┘  │
└─────────────────────────────────────────────────────────┘
                            │
                    ┌───────▼───────┐
                    │  Load Balancer │
                    │   (GCP HTTPS)  │
                    └───────┬───────┘
                            │
┌─────────────────────────────────────────────────────────┐
│                    Service Layer                         │
│  ┌──────────────────────────────────────────────────┐  │
│  │              Cloud Run Services                   │  │
│  │  ┌─────────┐  ┌─────────┐  ┌──────────────┐   │  │
│  │  │   API   │  │  Worker │  │   Scheduler   │   │  │
│  │  │  (Hono) │  │ (Queue) │  │   (Cron)     │   │  │
│  │  └─────────┘  └─────────┘  └──────────────┘   │  │
│  └──────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────┘
                            │
┌─────────────────────────────────────────────────────────┐
│                     Data Layer                           │
│  ┌──────────────┐  ┌──────────────┐  ┌─────────────┐  │
│  │  Cloud SQL   │  │ Cloud Storage│  │   Pub/Sub   │  │
│  │ (PostgreSQL) │  │   (Images)   │  │  (Queues)   │  │
│  └──────────────┘  └──────────────┘  └─────────────┘  │
└─────────────────────────────────────────────────────────┘
```

## 🎯 Design Principles

### 1. Clean Architecture
- **Separation of Concerns**: Clear boundaries between layers
- **Dependency Inversion**: Core business logic independent of frameworks
- **Testability**: Easy to test business logic in isolation
- **Flexibility**: Easy to swap implementations

### 2. Microservices Pattern
- **Service Isolation**: Each service has a single responsibility
- **Independent Deployment**: Services can be deployed independently
- **Scalability**: Services scale based on their specific needs
- **Resilience**: Failure in one service doesn't affect others

### 3. Event-Driven Architecture
- **Asynchronous Processing**: Heavy tasks processed in background
- **Loose Coupling**: Services communicate through events
- **Scalability**: Easy to add new consumers
- **Reliability**: Message queues ensure delivery

## 🔧 Key Components

### API Service
- **Framework**: Hono (lightweight, fast)
- **Pattern**: Clean Architecture with DI
- **Authentication**: JWT-based
- **Validation**: TypeSpec + Runtime validation
- **Documentation**: OpenAPI/Swagger

### Worker Service
- **Queue**: Google Cloud Pub/Sub
- **Processing**: Parallel job execution
- **Retry Logic**: Exponential backoff
- **Monitoring**: Structured logging
- **Scaling**: Auto-scaling based on queue depth

### Database Layer
- **Primary**: PostgreSQL (Cloud SQL)
- **Caching**: Redis (optional)
- **Migrations**: Versioned SQL scripts
- **Backup**: Automated daily backups
- **Replication**: Read replicas for scaling

### Storage Layer
- **Images**: Cloud Storage buckets
- **CDN**: Cloud CDN for global distribution
- **Lifecycle**: Automatic archival/deletion
- **Security**: Signed URLs for uploads

## 📊 Data Flow

### Workflow Execution Flow

```
1. Client → API: Submit workflow
2. API → Database: Store workflow definition
3. API → Pub/Sub: Queue execution job
4. Worker → Pub/Sub: Pick up job
5. Worker → Nodes: Execute node chain
6. Worker → Storage: Save results
7. Worker → Database: Update status
8. API → Client: Return results
```

### Node Data Passing

```
Node A → Output Schema → Data Resolver → Node B Input
         ↓                    ↓              ↓
    [Validation]        [Transformation]  [Execution]
```

## 🔐 Security Architecture

### Authentication & Authorization
- **JWT Tokens**: Stateless authentication
- **API Keys**: Service-to-service communication
- **IAM Roles**: GCP resource access
- **RBAC**: Role-based access control

### Data Security
- **Encryption at Rest**: Cloud SQL encryption
- **Encryption in Transit**: TLS 1.3
- **Secrets Management**: Google Secret Manager
- **Audit Logging**: All access logged

## ⚡ Performance Considerations

### Caching Strategy
1. **API Response Cache**: Redis/CDN
2. **Database Query Cache**: PostgreSQL
3. **Static Assets**: CDN edge locations
4. **Computed Results**: In-memory cache

### Optimization Techniques
- **Connection Pooling**: Database connections
- **Lazy Loading**: Load resources on demand
- **Batch Processing**: Group similar operations
- **Async Processing**: Non-blocking I/O

## 🚀 Scalability Design

### Horizontal Scaling
- **API**: 0-100 instances auto-scaling
- **Workers**: 0-50 instances based on queue
- **Database**: Read replicas for read scaling

### Vertical Scaling
- **CPU**: Up to 8 vCPUs per instance
- **Memory**: Up to 32GB per instance
- **Storage**: Unlimited with cloud storage

## 📈 Monitoring & Observability

### Metrics
- **Application**: Response time, error rate
- **Infrastructure**: CPU, memory, network
- **Business**: Workflows processed, success rate

### Logging
- **Structured Logging**: JSON format
- **Log Aggregation**: Cloud Logging
- **Log Analysis**: BigQuery for analytics

### Tracing
- **Distributed Tracing**: Cloud Trace
- **Request Correlation**: Trace IDs
- **Performance Analysis**: Bottleneck identification

## 🔄 Deployment Architecture

### CI/CD Pipeline
```
Code Push → GitHub Actions → Build → Test → Deploy → Monitor
              ↓                ↓       ↓       ↓        ↓
         [Lint/Format]    [Docker]  [Unit]  [GCP]  [Alerts]
```

### Environment Strategy
- **Development**: Local/Docker
- **Staging**: GCP with test data
- **Production**: GCP with auto-scaling

## 📚 Related Documentation

- [API Clean Architecture Details](clean-architecture.md)
- [Node System Design](node-system/unified-design.md)
- [Deployment Guide](../04-deployment/gcp/deployment-guide.md)
- [Technology Decisions](decisions/001-technology-stack.md)

---

For implementation details, see the source code in the repository.