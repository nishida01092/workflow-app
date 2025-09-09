# API Clean Architecture Guide

## Overview

The workflow-app API follows Clean Architecture principles to ensure maintainability, testability, and scalability. This guide explains the architecture and provides guidelines for development.

## Architecture Layers

### 1. Entity Layer (Domain Entities)
**Location**: `src/entity/`

Domain entities represent the core business objects of the application. They are plain TypeScript interfaces with no dependencies on external libraries or frameworks.

```typescript
// src/entity/workflow.ts
export interface Workflow {
  id: string;
  name: string;
  description?: string | null;
  status: 'draft' | 'active' | 'inactive';
  nodes: Array<WorkflowNode>;
  edges: Array<WorkflowEdge>;
  config: WorkflowConfig;
  webhookSecret?: string | null;
  createdAt: Date;
  updatedAt: Date;
}
```

### 2. Use Case Layer (Application Business Logic)
**Location**: `src/usecase/`

Use cases encapsulate application-specific business logic. They orchestrate the flow of data between entities and repositories.

```typescript
// src/usecase/workflow.usecase.ts
export class WorkflowUseCase implements IWorkflowUseCase {
  constructor(
    private workflowRepository: IWorkflowRepository,
    private executionRepository: IExecutionRepository,
    private queueUseCase: IQueueUseCase
  ) {}

  async createWorkflow(data: CreateWorkflowDto): Promise<Workflow> {
    // Business logic for creating a workflow
  }
}
```

### 3. Repository Layer (Data Access)
**Location**: `src/repository/`

Repositories handle data persistence and retrieval. They implement interfaces defined in `repository/interfaces/`.

```typescript
// src/repository/interfaces/workflow.repository.ts
export interface IWorkflowRepository {
  findById(id: string): Promise<Workflow | null>;
  findAll(): Promise<Array<Workflow>>;
  create(workflow: CreateWorkflowDto): Promise<Workflow>;
  update(id: string, workflow: UpdateWorkflowDto): Promise<Workflow>;
  delete(id: string): Promise<void>;
}
```

### 4. Infrastructure Services
**Location**: `src/services/`

External services (Queue, Storage, etc.) are wrapped with interfaces to enable dependency inversion.

```typescript
// src/services/interfaces/queue.service.ts
export interface IQueueService {
  addJob<T>(
    queueName: string,
    jobName: string,
    data: T,
    opts?: JobOptions
  ): Promise<Job<T>>;
  
  getJob(queueName: string, jobId: string): Promise<Job | undefined>;
  getQueueMetrics(queueName: string): Promise<QueueMetrics>;
}
```

### 5. Presentation Layer (Routes)
**Location**: `src/routes/`

HTTP routes handle incoming requests and delegate to use cases.

```typescript
// src/routes/workflows.ts
const container = Container.getInstance();
const workflowUseCase = container.getWorkflowUseCase();

workflowRoutes.post('/', async (c) => {
  try {
    const body = await c.req.json();
    const workflow = await workflowUseCase.createWorkflow(body);
    return c.json({ workflow }, 201);
  } catch (error) {
    // Error handling
  }
});
```

## Dependency Injection Container

The DI container (`src/config/container.ts`) manages all dependencies:

```typescript
export class Container {
  private static instance: Container;
  
  private constructor() {
    // Initialize infrastructure services
    this.queueService = new QueueService();
    
    // Initialize repositories
    this.workflowRepository = new WorkflowRepository();
    
    // Initialize use cases with dependencies
    this.workflowUseCase = new WorkflowUseCase(
      this.workflowRepository,
      this.executionRepository,
      this.queueUseCase
    );
  }
  
  static getInstance(): Container {
    if (!Container.instance) {
      Container.instance = new Container();
    }
    return Container.instance;
  }
}
```

## Development Guidelines

### 1. Creating a New Feature

When adding a new feature, follow these steps:

1. **Define the Entity** (if needed)
   ```typescript
   // src/entity/feature.ts
   export interface Feature {
     id: string;
     name: string;
     // ... other properties
   }
   ```

2. **Create Repository Interface**
   ```typescript
   // src/repository/interfaces/feature.repository.ts
   export interface IFeatureRepository {
     findById(id: string): Promise<Feature | null>;
     create(data: CreateFeatureDto): Promise<Feature>;
   }
   ```

3. **Implement Repository**
   ```typescript
   // src/repository/feature.repository.ts
   export class FeatureRepository implements IFeatureRepository {
     async findById(id: string): Promise<Feature | null> {
       // Implementation using PostgreSQL client
     }
   }
   ```

4. **Create Use Case Interface**
   ```typescript
   // src/usecase/interfaces/feature.usecase.ts
   export interface IFeatureUseCase {
     getFeature(id: string): Promise<Feature>;
     createFeature(data: CreateFeatureDto): Promise<Feature>;
   }
   ```

5. **Implement Use Case**
   ```typescript
   // src/usecase/feature.usecase.ts
   export class FeatureUseCase implements IFeatureUseCase {
     constructor(private featureRepository: IFeatureRepository) {}
     
     async createFeature(data: CreateFeatureDto): Promise<Feature> {
       // Business logic
       return this.featureRepository.create(data);
     }
   }
   ```

6. **Register in DI Container**
   ```typescript
   // src/config/container.ts
   private featureRepository: IFeatureRepository;
   private featureUseCase: IFeatureUseCase;
   
   private constructor() {
     this.featureRepository = new FeatureRepository();
     this.featureUseCase = new FeatureUseCase(this.featureRepository);
   }
   ```

7. **Create Routes**
   ```typescript
   // src/routes/features.ts
   const container = Container.getInstance();
   const featureUseCase = container.getFeatureUseCase();
   
   featureRoutes.post('/', async (c) => {
     const data = await c.req.json();
     const feature = await featureUseCase.createFeature(data);
     return c.json({ feature }, 201);
   });
   ```

### 2. Testing

Write tests for each layer:

1. **Repository Tests**: Test data access logic
2. **Use Case Tests**: Test business logic with mocked repositories
3. **Route Tests**: Test HTTP endpoints with mocked use cases

```typescript
// src/usecase/feature.usecase.test.ts
describe('FeatureUseCase', () => {
  let useCase: FeatureUseCase;
  let mockRepository: IFeatureRepository;
  
  beforeEach(() => {
    mockRepository = {
      findById: vi.fn(),
      create: vi.fn(),
    };
    useCase = new FeatureUseCase(mockRepository);
  });
  
  it('should create a feature', async () => {
    const data = { name: 'Test Feature' };
    const expected = { id: '1', ...data };
    
    vi.mocked(mockRepository.create).mockResolvedValue(expected);
    
    const result = await useCase.createFeature(data);
    
    expect(result).toEqual(expected);
    expect(mockRepository.create).toHaveBeenCalledWith(data);
  });
});
```

### 3. Error Handling

Use consistent error handling across layers:

```typescript
// Use case layer
async getWorkflow(id: string): Promise<Workflow> {
  const workflow = await this.workflowRepository.findById(id);
  if (!workflow) {
    throw new Error(`Workflow with id ${id} not found`);
  }
  return workflow;
}

// Route layer
try {
  const workflow = await workflowUseCase.getWorkflow(id);
  return c.json({ workflow });
} catch (error) {
  const message = error instanceof Error ? error.message : 'Unknown error';
  if (message.includes('not found')) {
    return c.json({ error: message }, 404);
  }
  return c.json({ error: message }, 500);
}
```

## Best Practices

1. **Keep entities pure**: No dependencies on external libraries
2. **Use interfaces for dependencies**: Enable testing and flexibility
3. **Inject dependencies through constructors**: Clear dependency declaration
4. **Keep use cases focused**: One use case per business operation
5. **Handle errors consistently**: Use descriptive error messages
6. **Write tests for each layer**: Ensure reliability and maintainability
7. **Use TypeScript strictly**: Enable all strict checks
8. **Document complex business logic**: Add comments for clarity

## Common Patterns

### Repository Pattern
```typescript
export class EntityRepository implements IEntityRepository {
  async findById(id: string): Promise<Entity | null> {
    const result = await db
      .select()
      .from(entities)
      .where(eq(entities.id, id))
      .limit(1);
    
    return result[0] || null;
  }
}
```

### Use Case Pattern
```typescript
export class EntityUseCase implements IEntityUseCase {
  constructor(
    private entityRepository: IEntityRepository,
    private relatedService: IRelatedService
  ) {}
  
  async performAction(id: string): Promise<Result> {
    // 1. Validate input
    // 2. Get entity
    // 3. Apply business logic
    // 4. Persist changes
    // 5. Trigger side effects
    // 6. Return result
  }
}
```

### Error Handling Pattern
```typescript
export class CustomError extends Error {
  constructor(
    message: string,
    public code: string,
    public statusCode: number
  ) {
    super(message);
    this.name = 'CustomError';
  }
}

// Usage
throw new CustomError('Entity not found', 'ENTITY_NOT_FOUND', 404);
```

## Migration from Legacy Code

When migrating from legacy code:

1. Start with entities - define clean interfaces
2. Create repository interfaces based on existing data access
3. Wrap existing implementations with repository classes
4. Extract business logic into use cases
5. Update routes to use use cases via DI container
6. Gradually refactor and improve each layer

## Conclusion

Clean Architecture provides a solid foundation for building maintainable and testable applications. By following these guidelines, you ensure that the workflow-app API remains flexible and easy to extend as requirements evolve.