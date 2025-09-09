# workflow-app MVP Implementation Plan

**Version**: 3.0.0  
**Last Updated**: 2025-08-21  
**Status**: Active Development with New Architecture

## Overview
This is the MVP implementation plan for "workflow-app," a **service orchestration platform focused exclusively on external service integration** for image processing workflows. Unlike traditional image processing tools that handle operations locally, workflow-app is designed as a **pure orchestration layer** that connects and coordinates external AI and cloud services through a Bring Your Own API Key (BYOK) model. The platform **does not perform any image processing on its own infrastructure**, instead delegating all operations to user-connected services like Cloudinary, OpenAI, Google Drive, and others.

## Core Design Principles

### Architecture Philosophy
1. **External Service Only**: All image processing exclusively through external APIs - no local processing
2. **Pure Orchestration Platform**: Focus on service coordination, not image manipulation
3. **Unified Node System**: One node per external service with multiple operation modes
4. **Zero Infrastructure**: No image processing or storage on our servers
5. **API Key Security**: User credentials encrypted client-side, never stored in plain text
6. **Metadata-Driven UI**: All node UIs generated from service metadata

### Technical Principles
1. **Type Safety**: Full TypeScript with strict mode
2. **Declarative Configuration**: JSON Schema-based node definitions
3. **Component Reusability**: Single generic UI system for all nodes
4. **Performance**: Lazy loading and virtualization for large workflows
5. **Extensibility**: Plugin system for community nodes

## MVP Scope

### Phase 1: Core Infrastructure (2 weeks)
1. **Generic Node UI System**
   - ✅ Metadata-driven node rendering
   - ✅ Dynamic form generation from JSON Schema
   - ✅ Unified node component for all services
   - Node registry with hot-reload support

2. **API Key Management System**
   - ✅ Client-side encryption (AES-256-GCM)
   - Secure credential storage
   - API key validation framework
   - Usage tracking and quota management

3. **Workflow Editor Foundation**
   - React Flow integration
   - Generic node palette
   - Dynamic port connections
   - Real-time validation

### Phase 2: Service Integration (2 weeks)
1. **Storage Services**
   - **Google Drive** (✅ Unified node implemented)
   - **AWS S3** (Unified node)
   - **Dropbox** (Unified node)

2. **AI Processing Services**
   - **Cloudinary** (Image processing)
   - **Remove.bg** (Background removal)
   - **OpenAI** (Vision + DALL-E)
   - **Stable Diffusion** (Via Replicate)

3. **Communication Services**
   - **Slack** (Notifications)
   - **Webhook** (Input/Output)
   - **Email** (SMTP)

### Phase 3: Advanced Features (1 month) 🚧 In Progress
1. **Workflow Management**
   - [ ] Version control
   - [ ] Templates library
   - [ ] Import/Export
   - [ ] Collaboration features

2. **Monitoring & Analytics** ✅ Complete (2025-09-04)
   - [x] Execution history - Real-time execution list with filtering
   - [x] Execution detail view with React Flow visualization
   - [x] Performance metrics - Duration tracking and status monitoring
   - [x] Error analytics - Detailed error logs and step-by-step debugging
   - [x] Real-time updates - Automatic polling for active executions
   - [ ] Cost tracking per service (Future)

### Not in MVP (Future)
- Self-hosted processing nodes
- Custom plugin development IDE
- Marketplace for community nodes
- Enterprise SSO/SAML
- Advanced scheduling
- Workflow branching logic

## Technology Stack

### Backend (Optimized for Performance)
- **Language**: TypeScript 5.x
- **Runtime**: Node.js 22.x LTS
- **Framework**: Hono (lightweight, fast)
- **API Contract**: TypeSpec → OpenAPI 3.1
- **Image Processing**: Sharp (with libvips)
- **Queue System**: Google Cloud Pub/Sub
- **Database**: PostgreSQL 15 (Cloud SQL in production)
- **ORM**: Drizzle ORM (type-safe, performant)
- **Validation**: Zod (schema validation)

### Frontend (Modern DX Focus)
- **Language**: TypeScript 5.x
- **Framework**: React 19
- **Build Tool**: Vite 6.x
- **Routing**: React Router v7
- **API Client**: OpenAPI TypeScript client
- **Workflow UI**: React Flow 12.x
- **State Management**: Zustand v5
- **Styling**: Tailwind CSS v4 + CSS Variables
- **UI Components**: HeroUI v2.8.0+ + custom components
- **Form Handling**: React Hook Form + Zod

### Development & Infrastructure
- **Package Manager**: pnpm 10.12.4+
- **Monorepo**: Turborepo + pnpm workspaces
- **Code Quality**: Biome (format + lint)
- **Testing**: Vitest + Testing Library
- **E2E Testing**: Playwright
- **Documentation**: TypeDoc + Docusaurus

### Node Package Architecture
- **Monorepo Structure**: `packages/nodes/*` for all node implementations
- **Common Interface**: `@workflow-app/node-core` base package
- **Publishing Strategy**: Each node published to npm independently
- **Type Safety**: Full TypeScript with strict mode
- **Testing**: Unit tests required for each node
- **Documentation**: Auto-generated from TypeScript

## System Architecture

### New Service-Integrated Architecture
```
┌──────────────────────────────────────────────────────┐
│                    User Browser                       │
│  ┌────────────┐  ┌─────────────┐  ┌──────────────┐  │
│  │  Workflow  │  │   API Key   │  │   Generic    │  │
│  │   Editor   │  │   Manager   │  │   Node UI    │  │
│  └──────┬─────┘  └──────┬──────┘  └───────┬──────┘  │
└─────────┼───────────────┼──────────────────┼─────────┘
          │               │                  │
          ├───────────────┴──────────────────┤
          │                                  │
          ▼                                  ▼
┌──────────────────────────────────────────────────────┐
│               workflow-app Backend (Minimal)                │
│  ┌────────────┐  ┌─────────────┐  ┌──────────────┐  │
│  │  Workflow  │  │  Execution  │  │   Webhook    │  │
│  │   Storage  │  │  Scheduler  │  │   Handler    │  │
│  └──────┬─────┘  └──────┬──────┘  └───────┬──────┘  │
└─────────┼───────────────┼──────────────────┼─────────┘
          │               │                  │
          └───────────────┼──────────────────┘
                          │
                          ▼
         ┌────────────────────────────────────┐
         │   External Services (User's APIs)   │
         │                                     │
         │  ┌─────────┐  ┌──────────────┐    │
         │  │Cloudinary│  │   OpenAI     │    │
         │  └─────────┘  └──────────────┘    │
         │  ┌─────────┐  ┌──────────────┐    │
         │  │   S3    │  │  Remove.bg   │    │
         │  └─────────┘  └──────────────┘    │
         │  ┌─────────┐  ┌──────────────┐    │
         │  │  Slack  │  │   Others...  │    │
         │  └─────────┘  └──────────────┘    │
         └─────────────────────────────────────┘
```

### Key Architecture Changes
1. **No Image Processing**: All processing delegated to external services
2. **Client-Side Encryption**: API keys encrypted in browser
3. **Unified Node System**: Single UI component for all nodes
4. **Direct API Calls**: Services called directly with user's credentials
5. **Minimal Backend**: Only workflow storage and scheduling

## Implementation Phases

### Phase 1: Foundation (Week 1) ✅ Completed
1. **Generic Node UI System**
   - ✅ Metadata-driven component architecture
   - ✅ JSON Schema form generation
   - ✅ Node registry system
   - ✅ Dynamic port configuration

2. **API Key Management**
   - ✅ Client-side encryption design
   - ✅ Secure storage architecture
   - ✅ Validation framework

3. **Service Integration Architecture**
   - ✅ Unified node design
   - ✅ BYOK model implementation
   - ✅ External service connectors

### Phase 2: Core Service Nodes (Week 2) 🚧 In Progress
1. **Storage Services**
   - ✅ Google Drive unified node
   - [ ] AWS S3 unified node
   - [ ] Dropbox unified node
   - [ ] Azure Blob unified node

2. **AI Processing Services**
   - [ ] Cloudinary integration
   - [ ] OpenAI (Vision + DALL-E)
   - [ ] Remove.bg integration
   - [ ] Stable Diffusion (Replicate)

3. **Communication Services**
   - [ ] Slack unified node
   - [ ] Webhook unified node
   - [ ] Email (SMTP) node

### Phase 3: Workflow Execution (Week 3) ✅ Partially Complete
1. **Execution Engine**
   - [x] Service orchestrator
   - [x] API call manager
   - [x] Error recovery system
   - [x] Rate limit handling

2. **User Experience**
   - [x] Visual workflow builder
   - [x] Real-time execution preview
   - [ ] Cost estimation
   - [x] Usage analytics dashboard

3. **Security & Compliance**
   - [ ] API key rotation
   - [ ] Audit logging
   - [ ] GDPR compliance
   - [ ] SOC2 preparation

### Phase 4: Production Ready (Week 4)
1. **Testing & Quality**
   - [ ] E2E test coverage
   - [ ] Performance benchmarks
   - [ ] Security audit
   - [ ] Documentation

2. **Deployment**
   - [ ] CI/CD pipeline
   - [ ] Infrastructure as Code
   - [ ] Monitoring setup
   - [ ] Backup strategy

### Phase 4: Production Deployment ✅ Complete
- [x] GCP infrastructure deployment via Terraform
- [x] Cloud Run services (API & Worker)
- [x] Cloud SQL PostgreSQL database
- [x] Cloud Storage buckets
- [x] Cloud Pub/Sub topics and subscriptions
- [x] Secret Manager integration
- [x] Load balancer and CDN configuration
- [x] Monitoring and alerting setup
- [x] Deployment automation with Makefile
- [x] Security audit and hardening
- [x] Load testing and benchmarking

### Phase 5: Current Status 🚧 Optimization
- [ ] Production validation
- [ ] Performance tuning
- [ ] Cost optimization
- [ ] Additional documentation
- [ ] Client SDK development

### Phase 6: Enhanced Node Implementation ✅ (2025-08-20)
**Newly Implemented Nodes:**
- [x] **google-drive-input** - Fetch images from Google Drive
  - OAuth2 and Service Account authentication
  - Multiple file source options (ID/Path/Search/Folder)
  - Streaming download with size limits
  - Optional caching for performance
- [x] **google-drive-output** - Save images to Google Drive
  - Flexible destination options (folder/root/custom path)
  - Multiple naming strategies (timestamp/UUID/custom)
  - File sharing and permissions management
  - Retry mechanism for reliability

## Data Models & Architecture

### Core Entities

```typescript
// Workflow Definition
interface Workflow {
  id: string;
  name: string;
  description?: string;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  config: WorkflowConfig;
  status: 'draft' | 'active' | 'inactive';
  createdAt: Date;
  updatedAt: Date;
}

// Node Instance in Workflow
interface WorkflowNode {
  id: string;
  type: NodeType;
  position: { x: number; y: number };
  config: Record<string, unknown>;
  validation?: NodeValidation;
}

// Node Type Registry
type NodeType = 
  | 'webhook-trigger' 
  | 'cloudinary'
  | 'google-drive-input'
  | 'google-drive-output'
  | 'openai'
  | 'slack'
  | 'webhook-output';

// Execution Context
interface Execution {
  id: string;
  workflowId: string;
  status: ExecutionStatus;
  trigger: TriggerData;
  steps: ExecutionStep[];
  startedAt: Date;
  completedAt?: Date;
  error?: ExecutionError;
}

interface ExecutionStep {
  nodeId: string;
  status: ExecutionStatus;
  input: unknown;
  output?: unknown;
  error?: string;
  startedAt: Date;
  completedAt?: Date;
}

type ExecutionStatus = 
  | 'queued'
  | 'processing' 
  | 'completed' 
  | 'failed' 
  | 'cancelled';
```

### Job Queue Schema

```typescript
interface ImageProcessingJob {
  id: string;
  executionId: string;
  nodeId: string;
  priority: number;
  payload: {
    imageUrl: string;
    config: Record<string, unknown>;
  };
  attempts: number;
  maxAttempts: number;
  createdAt: Date;
}
```

## API Design (RESTful + Real-time)

### Core API Endpoints

#### Workflow Management
- `GET /api/v1/workflows` - List with pagination
- `POST /api/v1/workflows` - Create new workflow
- `GET /api/v1/workflows/:id` - Get single workflow
- `PUT /api/v1/workflows/:id` - Update workflow
- `DELETE /api/v1/workflows/:id` - Soft delete
- `POST /api/v1/workflows/:id/validate` - Validate configuration

#### Execution
- `POST /api/v1/webhooks/:workflowId` - Trigger execution
- `GET /api/v1/executions` - List executions with filters
- `GET /api/v1/executions/:id` - Get execution details
- `GET /api/v1/executions/:id/logs` - Stream execution logs

#### Health & Monitoring
- `GET /api/v1/health` - Service health check
- `GET /api/v1/metrics` - Prometheus metrics

### WebSocket Events (Future)
- Real-time execution updates: `ws://api/v1/executions/:id/stream`
- Workflow editor collaboration
- Live metrics dashboard

## Security Considerations

1. **Non-persistent Image Data**
   - Process only in memory
   - Immediately discard after processing completion

2. **Webhook Validation**
   - Token-based simple authentication
   - Rate limiting implementation

3. **Resource Limits**
   - Image size limit (10MB)
   - Processing timeout (30 seconds)

4. **Secret Management (Open Source Compliance)**
   - Include .env.example file in repository
   - Add actual .env file to .gitignore
   - Document environment variable setup in README
   - Encrypt user API keys before storing in DB

## Development Schedule (Accelerated Timeline)

### Week 0 (Pre-development)
- Day 1-2: Environment setup, team onboarding

### Week 1 (Foundation)
- All three tracks working in parallel
- Daily standups for coordination
- First integration test by end of week

### Week 2-3 (Core Development)
- Feature development with continuous integration
- Daily deployments to staging environment
- Incremental feature releases

### Week 4 (Integration & Testing)
- Feature freeze
- Intensive testing and bug fixes
- Performance optimization

### Week 5 (MVP Launch)
- Final testing and documentation
- Deployment preparation
- Launch readiness review

**Total Timeline**: 5 weeks (1 week faster than original plan)

## Success Metrics

### Technical Metrics
- **Performance**: Process 1MB image < 2 seconds
- **Concurrency**: Handle 50 simultaneous workflows
- **Reliability**: 99.9% uptime for webhook endpoint
- **Memory**: < 100MB per image processing job
- **API Response**: < 200ms for CRUD operations

### Quality Metrics
- **Test Coverage**: > 80% for critical paths
- **Type Coverage**: 100% TypeScript strict mode
- **Bundle Size**: < 500KB for initial load
- **Accessibility**: WCAG 2.1 AA compliant

### User Experience Metrics
- **Workflow Creation**: < 2 minutes for basic workflow
- **Error Recovery**: Clear error messages with actionable steps
- **Documentation**: 100% API endpoint documentation

## Risks and Mitigation

| Risk | Mitigation Strategy |
|------|-------------------|
| **Performance Bottlenecks** | • Implement worker pool pattern<br>• Use Sharp's streaming API<br>• Cache processed images temporarily |
| **Memory Leaks** | • Strict memory monitoring<br>• Automatic job cleanup<br>• Resource limits per job |
| **Complex Workflows** | • Start with linear flows only<br>• Validate node connections<br>• Clear error boundaries |
| **Security Vulnerabilities** | • Input validation at all layers<br>• Rate limiting on webhooks<br>• Sandboxed image processing |
| **Scalability Issues** | • Horizontal scaling ready<br>• Distributed caching support<br>• Stateless API design |

## Post-MVP Roadmap

### Phase 1: Authentication & Storage (Month 2)
- OAuth2 authentication system
- Multi-tenant architecture
- Google Drive & Dropbox integrations
- S3-compatible storage support

### Phase 2: Advanced Processing (Month 3)
- AI-powered nodes (background removal, upscaling)
- Batch processing capabilities
- Conditional workflow logic
- Custom node SDK

### Phase 3: Enterprise Features (Month 4)
- Team collaboration
- Role-based access control
- Audit logging
- SLA guarantees
- Usage-based billing

### Phase 4: Scale & Ecosystem (Month 5-6)
- Marketplace for custom nodes
- Public API for developers
- Video processing support
- Mobile app for monitoring