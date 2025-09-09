# Worker Architecture

The workflow-app worker follows Clean Architecture principles with clear separation of concerns and dependency inversion.

## Directory Structure

```
src/
├── cmd/                    # CLI entry points
│   └── worker.ts          # Main CLI command handler
├── config/                # Configuration
│   ├── container.ts       # Dependency injection container
│   └── env.ts            # Environment configuration
├── entity/                # Domain entities
│   ├── job.ts            # Job-related entities
│   └── image-processing.ts # Image processing entities
├── repository/            # Data access layer
│   ├── interfaces/       # Repository interfaces
│   ├── image.repository.ts       # Image storage operations
│   └── notification.repository.ts # API notification operations
├── services/             # Infrastructure services
│   ├── interfaces/      # Service interfaces
│   ├── pubsub.service.ts       # Google Pub/Sub implementation
│   ├── image-processor.service.ts # Image processing service
│   └── logger.ts               # Logging service
├── usecase/             # Business logic layer
│   ├── interfaces/     # Use case interfaces
│   ├── image-processing.usecase.ts # Image processing logic
│   └── webhook-delivery.usecase.ts # Webhook delivery logic
└── index.ts            # Main entry point
```

## Architecture Layers

### 1. Entity Layer
- Contains domain entities and business objects
- No dependencies on external frameworks
- Pure TypeScript interfaces and types

### 2. Use Case Layer
- Implements business logic
- Orchestrates operations between repositories and services
- Depends only on entity layer and repository/service interfaces

### 3. Repository Layer
- Handles data persistence and external API communication
- Implements repository interfaces
- Isolates data access concerns

### 4. Service Layer
- Provides infrastructure services (queue, image processing)
- Implements service interfaces
- Can be swapped out for different implementations

### 5. Configuration Layer
- Manages dependency injection
- Handles environment configuration
- Provides container for all dependencies

## Dependency Injection

The DI container (`config/container.ts`) manages all dependencies:

```typescript
const container = Container.getInstance();
const imageProcessingUseCase = container.getImageProcessingUseCase();
```

## Message Queue Abstraction

The worker uses Google Cloud Pub/Sub for message queuing in all environments.

Configuration:
```typescript
USE_PUBSUB=true  # Always use Google Pub/Sub
```

## Key Design Patterns

### 1. Dependency Inversion
All high-level modules depend on abstractions (interfaces), not concrete implementations.

### 2. Single Responsibility
Each class has one reason to change:
- Repositories handle data access
- Use cases handle business logic
- Services handle infrastructure concerns

### 3. Interface Segregation
Interfaces are focused and specific to their consumers.

### 4. Repository Pattern
Abstracts data access behind interfaces, making the system testable and maintainable.

## Testing Strategy

The clean architecture enables comprehensive testing:

1. **Unit Tests**: Test use cases with mocked repositories/services
2. **Integration Tests**: Test repositories with real external services
3. **End-to-End Tests**: Test complete workflows through the container

## Environment Configuration

Configuration is centralized in `config/env.ts` with Zod validation:

```typescript
export const env = {
  WORKER_CONCURRENCY: 5,
  USE_PUBSUB: false,
  GCP_PROJECT_ID: '',
  // ... other config
};
```

## Adding New Features

To add a new processing node:

1. Define entities in `entity/`
2. Create repository interfaces in `repository/interfaces/`
3. Implement repositories in `repository/`
4. Create use case interfaces in `usecase/interfaces/`
5. Implement use cases in `usecase/`
6. Register in the DI container
7. Add tests for each layer

## Benefits

- **Testability**: Each layer can be tested independently
- **Maintainability**: Clear separation of concerns
- **Flexibility**: Easy to swap implementations
- **Scalability**: Clean boundaries enable team collaboration
- **Type Safety**: Full TypeScript with interfaces