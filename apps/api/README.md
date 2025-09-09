# API Service

REST API server for Workflow App platform built with Hono and Clean Architecture.

## Architecture

This service follows Clean Architecture principles with clear separation of concerns:

- **Entity Layer** (`src/entity/`) - Domain entities and business rules
- **Use Case Layer** (`src/usecase/`) - Application business logic
- **Repository Layer** (`src/repository/`) - Data access abstractions
- **Infrastructure** (`src/services/`) - External service integrations
- **Presentation** (`src/routes/`) - HTTP endpoints

## Setup

### Environment Variables
```bash
cp .env.example .env
# Edit .env with your configuration
```

### Database Setup
```bash
# Generate database types
pnpm db:generate

# Run migrations
pnpm db:migrate
```

## Development

### Commands
```bash
pnpm dev         # Start development server with hot reload
pnpm build       # Build for production
pnpm start       # Start production server
pnpm test        # Run tests
pnpm test:watch  # Run tests in watch mode
```

### Adding New Features

#### 1. Create a New Endpoint
1. Define TypeSpec model in `src/typespec/`
2. Create repository interface and implementation
3. Create use case interface and implementation  
4. Register in DI container (`src/config/container.ts`)
5. Create route handler in `src/routes/`
6. Run `pnpm typespec:compile` to update OpenAPI spec

#### 2. Modify Database Schema
1. Update schema in `src/repository/schema/`
2. Run `pnpm db:generate` to create migration
3. Run `pnpm db:migrate` to apply changes

## API Endpoints

### Core Endpoints
- `GET /health` - Health check
- `GET /ready` - Readiness check

### Workflow Management
- `GET /workflows` - List workflows
- `POST /workflows` - Create workflow
- `GET /workflows/:id` - Get workflow details
- `PUT /workflows/:id` - Update workflow
- `DELETE /workflows/:id` - Delete workflow

### Execution
- `POST /workflows/:id/execute` - Execute workflow
- `GET /executions` - List executions
- `GET /executions/:id` - Get execution status

## Testing

Tests are organized by layer:
```
tests/
├── entity/     # Entity tests
├── usecase/    # Use case tests
├── repository/ # Repository tests
└── routes/     # API endpoint tests
```

Run specific test:
```bash
pnpm test src/usecase/workflow.usecase.test.ts
```

## Dependencies

### Core
- **Hono** - Web framework
- **Drizzle ORM** - Database ORM
- **PostgreSQL** - Primary database
- **Zod** - Schema validation

### Infrastructure  
- **Google Cloud Pub/Sub** - Message queue
- **Google Cloud Storage** - File storage
- **Sharp** - Image processing

## Configuration

Configuration is managed through environment variables and the DI container:

```typescript
// src/config/container.ts
container.bind(TYPES.WorkflowRepository).to(WorkflowRepository);
container.bind(TYPES.WorkflowUseCase).to(WorkflowUseCase);
```

## Error Handling

All errors are handled through the global error middleware with standardized responses:

```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Error description",
    "details": {}
  }
}
```