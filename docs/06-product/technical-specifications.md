# workflow-app Technical Specifications

**Last Updated**: December 2024
**Status**: Active Development

## Table of Contents
1. [Platform Deployment Models](#1-platform-deployment-models)
2. [Architecture Principles](#2-architecture-principles)
3. [API Design and Development Flow](#3-api-design-and-development-flow)
4. [Development Environment & Build System](#4-development-environment--build-system)
5. [Backend](#5-backend)
6. [Frontend](#6-frontend)
7. [AI Integration Node Specifications](#7-ai-integration-node-specifications)
8. [Testing Strategy](#8-testing-strategy)
9. [Database and Core Architecture](#9-database-and-core-architecture)
10. [Node Connection Architecture](#10-node-connection-architecture)
11. [Clean Architecture Layer Structure](#11-clean-architecture-layer-structure)
12. [Security and Secret Management](#12-security-and-secret-management)
13. [Error Handling and Resilience](#13-error-handling-and-resilience)
14. [Execution Monitoring System](#14-execution-monitoring-system)
15. [Project Directory Structure](#15-project-directory-structure)

## 1. Platform Deployment Models

(No changes)

## 2. Architecture Principles

| Item | Requirements | Purpose/Rationale |
|------|--------------|-------------------|
| **Non-persistent Image Storage** | 🖼️ The application will not persistently store image data.<br>Processing will be performed in memory and data will be promptly discarded after completion. | To protect user data privacy and minimize platform storage costs. |
| **Trigger-driven** | All workflows are initiated by external events (triggers).<br>The application itself does not implement direct file upload functionality. | To specialize in automating image processing workflows and clarify application responsibilities. |

## 3. API Design and Development Flow

| Item | Requirements | Purpose/Rationale |
|------|--------------|-------------------|
| **API Definition Language** | TypeSpec | For writing type-safe and reusable API definitions. Enables protocol-independent definitions. |
| **API Schema** | OpenAPI 3.x | Auto-generated from TypeSpec. Enables diverse tool integration as an industry-standard schema. |
| **Client Code Generation** | Using tools like OpenAPI Generator to auto-generate TypeScript clients from defined schemas. | To keep frontend and backend API types constantly synchronized, prevent manual implementation errors, and improve development efficiency. |

## 4. Development Environment & Build System

| Item | Requirements | Purpose/Rationale |
|------|--------------|-------------------|
| **Node.js Version** | v22.17.0 | Use the latest LTS version to ensure stability and performance. |
| **Package Manager** | pnpm 10.12.4 | To optimize node_modules disk usage and achieve fast package installation. |
| **Monorepo Management** | pnpm Workspaces | To manage frontend, backend, and each functional node in a single repository. |
| **Build System** | Turborepo | To execute tasks (build, test, etc.) within the monorepo at high speed. |
| **Version Management** | Changesets | Automates version management and CHANGELOG generation for each package in the monorepo. Follows semantic versioning. |
| **Command Utility** | Makefile | Simplify and standardize frequently used commands. Provide unified interface for development environment setup, test execution, etc. |
| **Linter/Formatter** | Biome | Fast and unified linting and formatting. Used as a replacement for ESLint and Prettier. |
| **CI/CD** | GitHub Actions | Automated testing, linting, type checking, and building on pull requests. |

## 5. Backend

| Item | Requirements | Purpose/Rationale |
|------|--------------|-------------------|
| **Language** | TypeScript | Improved code robustness and maintainability through static typing. |
| **Runtime** | Node.js | Strong in asynchronous I/O, suitable for image stream processing and API integration. |
| **Framework** | Hono | 🔥 Lightweight and ultra-fast web framework. Implements APIs conforming to OpenAPI schema. |
| **Architecture** | Clean Architecture | Improves testability and maintainability by separating business logic and framework. Achieves loosely coupled design through dependency inversion. Infrastructure services are injected via interfaces. |
| **External Services** | BYOK Model | Users connect their own AI service accounts (Cloudinary, OpenAI, etc.) for image processing |

## 6. Frontend

| Item | Requirements | Purpose/Rationale |
|------|--------------|-------------------|
| **Language** | TypeScript | Improved development efficiency through language unification with backend. |
| **Framework** | React | Optimal for component-based UI construction. |
| **API Client** | Uses auto-generated clients from OpenAPI for type-safe API communication. |
| **Routing** | React Router | De facto standard for managing screen transitions in SPA (Single Page Application). |
| **UI Library** | React Flow | Used for workflow editor to visually build image processing pipelines. |
| **Styling** | Tailwind CSS v4 | Utility-first CSS framework for rapid UI development. No tailwind.config file required. |
| **Component Library** | HeroUI v2.8.0+ | Modern React component library with comprehensive UI components and design system. |

## 7. AI Integration Node Specifications

Basic Policy: Adopts a "BYO (Bring Your Own) model" where users connect their own image processing AI service accounts (API keys, etc.).

| Item | Requirements | Example Compatible Nodes |
|------|--------------|--------------------------|
| **Credential Management** | 🔑 API keys etc. are registered through dedicated UI. Encrypted and stored in DB. | OpenAI (GPT-4o Vision, DALL-E 3), Google Cloud Vision AI, Stability AI, etc. |

## 8. Testing Strategy

| Item | Requirements | Purpose/Rationale |
|------|--------------|-------------------|
| **Test Framework** | Vitest | Fast, excellent integration with Vite, ESM native support. Built-in TypeScript support. |
| **DOM Test Environment** | jsdom | Used when DOM APIs are needed for frontend component testing. |
| **Coverage Tool** | Vitest built-in (c8) | Unified coverage report generation. Used for both frontend and backend. |
| **Testing Policy** | Unit tests, Integration tests, E2E tests | Implement tests for each layer of Clean Architecture. Coverage target: 70% or higher. |
| **API Mocking** | MSW (Mock Service Worker) | For mocking HTTP requests in tests and development. Enables realistic API behavior simulation. |

## 9. Database and Core Architecture

| Item | Requirements |
|------|--------------|
| **Database** | PostgreSQL 15 (Cloud SQL in production, Docker in development) |
| **ORM** | Drizzle ORM (TypeScript-native, type-safe database operations) |
| **Asynchronous Processing** | Google Cloud Pub/Sub |
| **Development Style** | Monorepo structure with pnpm + Turborepo. Each node is developed as an independent package. |

## 10. Node Connection Architecture

### Node Connection Rules

| Item | Requirements | Purpose/Rationale |
|------|--------------|-------------------|
| **Multiple Connections** | ✅ Each node can connect to multiple other nodes | Enables complex workflow patterns like branching, merging, and parallel processing |
| **Connection Handlers** | 🔌 Each node has exactly 2 connection handlers: 1 input, 1 output | Simplifies connection logic and maintains consistency across all node types |
| **Input Handler** | Single input handler can receive connections from multiple source nodes | Allows data aggregation and workflow merging |
| **Output Handler** | Single output handler can send connections to multiple target nodes | Enables data distribution and workflow branching |
| **Connection Types** | Data flows unidirectionally from output to input handlers | Ensures clear data flow and prevents circular dependencies |
| **Data Binding** | 🔗 Dynamic data binding between connected nodes | Enables parameters to reference data from upstream nodes using static, dynamic, or expression-based bindings |

### Connection Handler Specifications

```typescript
interface NodeConnectionHandlers {
  input: {
    id: 'input';
    type: 'target';
    position: Position.Left;
    maxConnections: Infinity;  // Can receive from multiple sources
  };
  output: {
    id: 'output';
    type: 'source';
    position: Position.Right;
    maxConnections: Infinity;  // Can send to multiple targets
  };
}
```

### Data Binding System

The platform implements a comprehensive data binding system that allows nodes to dynamically reference and use data from connected upstream nodes:

```typescript
interface DataBinding {
  type: 'static' | 'dynamic' | 'expression';
  
  // Static: Direct value input
  static?: { value: any };
  
  // Dynamic: Reference data from connected nodes
  dynamic?: {
    sourceNodeId: string;
    fieldPath: string;      // Dot notation (e.g., "data.user.email")
    transform?: any;         // Optional transformation
    fallback?: any;          // Fallback value if field is missing
  };
  
  // Expression: JavaScript expressions for complex logic
  expression?: {
    code: string;            // JS expression
    inputs: string[];        // List of required node IDs
    sandbox?: boolean;       // Security sandbox mode
    timeout?: number;        // Execution timeout
  };
}
```

### Data Selector UI Component

The Data Selector provides an intuitive interface for configuring data bindings:

| Feature | Description | User Benefit |
|---------|-------------|--------------|
| **Mode Tabs** | Static, Dynamic, Expression modes | Choose appropriate binding method for the use case |
| **Node Discovery** | Automatic detection of connected upstream nodes | Easy access to available data sources |
| **Field Explorer** | Browse and search available fields from source nodes | Quick field selection with type information |
| **Sample Data Preview** | Shows example values from connected nodes | Understand data structure before binding |
| **Expression Builder** | Code editor with input hints | Create complex data transformations |
| **Type Indicators** | Visual chips showing data types | Prevent type mismatches |

## 11. Clean Architecture Layer Structure

| Layer | Responsibilities | Examples |
|-------|------------------|----------|
| **Entities** | Business entities and business rules | Workflow, Node, ExecutionLog |
| **Use Cases** | Application-specific business logic | CreateWorkflow, ExecuteWorkflow, ProcessImage |
| **Interface Adapters** | Conversion layer for external systems | Controllers, Presenters, Gateways, Service Interfaces |
| **Frameworks & Drivers** | Frameworks and tools | Hono, React, PostgreSQL, Cloud Pub/Sub, Sharp |

## 12. Security and Secret Management

| Item | Requirements | Purpose/Rationale |
|------|--------------|-------------------|
| **Environment Variables** | Provide .env.example file, add actual .env file to .gitignore | To prevent secret information from being included in the repository. |
| **Configuration Management** | dotenv + zod for schema validation | To ensure type safety of environment variables and prevent missing required items. |
| **API Key Protection** | User API keys encrypted in DB (AES-256-GCM) | To protect API keys even if the database is compromised. |
| **Access Tokens** | Short-lived JWT tokens (simplified implementation in development phase) | For session management and API authentication. |
| **Development Environment** | Provide default values for local development (prohibited in production) | To allow developers to start development immediately. |
| **Documentation** | Clearly document environment variable setup in README | To provide proper setup guide as an open-source project. |

## 13. Error Handling and Resilience

### Error Retry Mechanism

| Component | Requirements | Purpose/Rationale |
|-----------|--------------|-------------------|
| **Error Classifier** | Categorizes errors by type (network, rate_limit, auth, validation, server, unknown) | Determines whether an error is retryable and suggests appropriate delay |
| **Retry Manager** | Implements exponential backoff with jitter (base delay * 2^attempt ± 20%) | Prevents thundering herd and distributes retry attempts |
| **Database Tracking** | Stores retry attempts in `execution_step_retries` table | Enables retry history analysis and debugging |
| **Service-specific Handling** | Custom retry configurations per external service | Optimizes retry behavior for each service's characteristics |
| **Dead Letter Queue** | Failed messages after max attempts go to DLQ | Prevents message loss and enables manual intervention |

### Retry Configurations by Service

| Service | Max Attempts | Initial Delay | Max Delay | Special Handling |
|---------|--------------|---------------|-----------|-----------------|
| **Cloudinary** | 3 | 2s | 60s | Rate limits, processing timeouts |
| **OpenAI** | 3 | 1s | 20s | Model overload, token limits |
| **Google Drive** | 3 | 1s | 30s | Token refresh on 401 |
| **Slack** | 3 | 1s | 60s | Respects short/long term rate limits |
| **Default** | 3 | 1s | 30s | Standard exponential backoff |

### Error Categories

| Category | Retryable | Examples | Suggested Action |
|----------|-----------|----------|------------------|
| **network** | ✅ | ECONNREFUSED, ETIMEDOUT, socket errors | Retry with exponential backoff |
| **rate_limit** | ✅ | HTTP 429, quota exceeded | Retry with service-specific delay |
| **server** | ✅ | HTTP 500-599, service unavailable | Retry with standard backoff |
| **auth** | ⚠️ | HTTP 401/403 (retryable only for expired tokens) | Refresh token then retry |
| **validation** | ❌ | HTTP 400/422, invalid input | Do not retry, fix input |
| **unknown** | ❌ | Unclassified errors | Do not retry by default |

## 14. Execution Monitoring System

### Overview
Real-time monitoring and analytics system for workflow executions, providing comprehensive visibility into workflow performance, errors, and status.

### Architecture Components

| Component | Technology | Purpose |
|-----------|------------|---------|
| **Execution Store** | Zustand v5 | Centralized state management for execution data |
| **Real-time Updates** | Polling (30s intervals) | Automatic refresh for active executions |
| **Visualization** | React Flow 12.x | Visual representation of workflow execution flow |
| **Log Streaming** | Virtual scrolling | Efficient handling of large log volumes |
| **Data Persistence** | PostgreSQL | Execution history and logs storage |

### Execution Monitoring Features

#### Execution List View
| Feature | Description | User Benefit |
|---------|-------------|--------------|
| **Status Filtering** | Filter by queued, processing, completed, failed, cancelled | Quick access to relevant executions |
| **Workflow Filtering** | Search by workflow ID | Find specific workflow runs |
| **Pagination** | Server-side pagination with configurable page size | Handle large execution histories |
| **Statistics Dashboard** | Real-time counts by status | At-a-glance system health |
| **Inline Actions** | Cancel/Retry directly from list | Quick execution management |

#### Execution Detail View
| Feature | Description | User Benefit |
|---------|-------------|--------------|
| **Visual Flow** | React Flow diagram showing node execution status | Understand execution flow at a glance |
| **Step-by-Step Progress** | Real-time progress indicators | Track execution through workflow |
| **Duration Tracking** | Per-step and total execution time | Performance analysis |
| **Input/Output Data** | JSON view of node data | Debug data transformations |
| **Error Details** | Detailed error messages and stack traces | Quick problem identification |

#### Log Management
| Feature | Description | User Benefit |
|---------|-------------|--------------|
| **Level Filtering** | Filter by info, warn, error, debug | Focus on relevant messages |
| **Search** | Full-text search across logs | Find specific events |
| **Auto-scroll** | Automatic scrolling for live logs | Follow execution in real-time |
| **Export** | Download logs as text file | Offline analysis and sharing |
| **Metadata View** | Collapsible metadata for each log entry | Access detailed context |

### API Endpoints

```typescript
// Execution Management APIs
GET    /api/v1/executions              // List executions with filters
GET    /api/v1/executions/:id          // Get execution details
GET    /api/v1/executions/:id/steps    // Get execution steps
GET    /api/v1/executions/:id/logs     // Get execution logs
POST   /api/v1/executions/:id/cancel   // Cancel running execution
POST   /api/v1/executions/:id/retry    // Retry failed execution
```

### Performance Optimizations

| Optimization | Implementation | Impact |
|--------------|----------------|--------|
| **Virtual Scrolling** | Large log lists rendered on-demand | Handles 10,000+ logs smoothly |
| **Debounced Search** | 300ms delay on search input | Reduces unnecessary API calls |
| **Memoized Components** | React.memo for list items | Prevents unnecessary re-renders |
| **Lazy Loading** | Code splitting for detail views | Faster initial page load |
| **Smart Polling** | Poll only for active executions | Reduces server load |

## 15. Project Directory Structure

Adopts monorepo structure, managed separately in apps, packages, and nodes. Directory names use singular form.

**Note**: The directory structure follows Clean Architecture principles:
- **repository/** - Data access layer (formerly `db/`)
- **services/** - Infrastructure services (Pub/Sub, Storage, etc.) with interfaces for dependency injection
- **usecase/** - Business logic layer
- **entity/** - Domain entities
- All dependencies are injected through a DI container to maintain loose coupling and testability

### 13.1 Root Structure

```
workflow-app/
├── apps/         # Application layer
├── packages/     # Shared packages
├── nodes/        # Node packages (independently developed)
├── docs/         # Documentation
└── tests/        # Test files
    └── k6/       # Load testing scripts
```

### 13.2 Application Structure (apps/)

```
apps/
├── api/          # Hono API server
│   ├── config/       # Configuration files (env, DI container)
│   ├── middleware/   # Middleware functions (auth, error handling, etc.)
│   ├── routes/       # HTTP routes (presentation layer)
│   ├── usecase/      # Business logic layer
│   │   └── interfaces/   # UseCase interfaces
│   ├── entity/       # Domain entities
│   ├── repository/   # Data access layer
│   │   ├── interfaces/   # Repository interfaces
│   │   ├── schema/       # Database schemas
│   │   └── migrations/   # Database migrations
│   ├── services/     # Infrastructure services
│   │   ├── interfaces/   # Service interfaces
│   │   ├── pubsub.ts     # Pub/Sub implementation
│   │   ├── storage.ts    # Cloud Storage implementation
│   │   └── logger.ts     # Logging service
│   ├── typespec/     # TypeSpec API definitions
│   └── utils/        # Utility functions (logger, helpers)
├── web/          # React frontend (React Router v7)
│   └── src/
│       ├── routes/        # React Router v7 file-based routing (colocation-focused)
│       │   ├── _layout.tsx
│       │   ├── _layout.ErrorBoundary.tsx (planned)
│       │   ├── index.tsx
│       │   ├── index.test.tsx
│       │   ├── index.clientLoader.ts (planned)
│       │   ├── workflows/
│       │   │   ├── index.tsx
│       │   │   ├── index.clientLoader.ts (planned)
│       │   │   ├── $id/
│       │   │   │   ├── index.tsx
│       │   │   │   ├── index.clientLoader.ts (planned)
│       │   │   │   ├── index.ErrorBoundary.tsx (planned)
│       │   │   │   └── components/     # Route-specific components
│       │   │   │       ├── WorkflowEditor.tsx
│       │   │   │       └── NodePanel.tsx (planned)
│       │   │   └── new/
│       │   │       ├── index.tsx
│       │   │       ├── index.clientLoader.ts (planned)
│       │   │       └── components/
│       │   │           └── WorkflowForm.tsx (planned)
│       │   └── executions/ ✅ (implemented)
│       │       ├── index.tsx
│       │       ├── $id/
│       │       │   └── index.tsx
│       │       └── components/
│       │           ├── ExecutionList.tsx
│       │           ├── ExecutionDetail.tsx
│       │           └── ExecutionLogs.tsx
│       ├── components/    # Shared components (planned)
│       │   ├── ui/       # Generic UI components
│       │   └── common/   # Common components
│       ├── hooks/        # Shared custom hooks (planned)
│       ├── stores/       # Zustand stores (planned)
│       ├── lib/          # Utility functions (planned)
│       ├── api/          # Auto-generated API client (planned)
│       ├── test/         # Test setup files
│       ├── root.tsx      # Root component
│       ├── routes.ts     # Route configuration
│       ├── entry.client.tsx  # Client entry point
│       ├── app.css       # App styles
│       └── index.css     # Global styles
└── worker/       # Job worker process (Pub/Sub)
    └── src/
        ├── index.ts      # Worker entry point
        └── processors/   # Job processors
            ├── image-processing.ts    # Image processing jobs
            └── webhook-delivery.ts    # Webhook delivery jobs
```

### 13.3 Shared Packages Structure (packages/)

```
packages/
├── tsconfig/          # Shared TypeScript configuration
│   ├── base.json     # Base configuration with strict mode
│   ├── node.json     # Node.js application configuration
│   └── library.json  # Library/package configuration
├── shared/           # Shared code and utilities
├── nodes/            # Node-related shared code
└── ui/               # Shared UI components
```

### 13.4 Node Structure (nodes/)

Each node is developed as an independent package:

```
nodes/
├── cloudinary/        # Cloudinary image processing
├── google-drive/      # Google Drive storage operations
├── openai/           # OpenAI Vision & DALL-E
├── slack/            # Slack integration
└── webhook/          # Webhook trigger/output
```

### 13.5 Naming Conventions

- **Directory names**: Singular form (e.g., component, entity, route)
- **File names**: Kebab case (e.g., webhook-trigger.ts)
- **Classes/Interfaces**: Pascal case (e.g., ResizeNode)
- **Variables/Functions**: Camel case (e.g., processImage)

### 13.6 Makefile Usage Examples

Place appropriate Makefiles at the project root and for each application to improve development efficiency.

```makefile
# Root Makefile
.PHONY: setup install dev test build clean

setup:
	pnpm install
	cp .env.example .env

dev:
	pnpm dev

test:
	pnpm test

build:
	pnpm build

# apps/api/Makefile
.PHONY: dev test migration

dev:
	pnpm dev

test:
	pnpm test:unit
	pnpm test:integration

migration:
	make gcp-db-apply
```