# Development Guide

Complete development documentation for working with the workflow-app codebase.

## 📚 Contents

### Core Documentation
- **[Setup Guide](setup.md)** - Complete development environment setup
- **[API Reference](../09-api/reference.md)** - REST API endpoints and usage
- **[Makefile Usage](makefile-usage.md)** - Development commands and scripts

### Database
- **[Migrations](database/migrations.md)** - Database schema and migration management

### Testing
- **[Test Strategy](testing/test-strategy.md)** - Testing guidelines and best practices

## 🚀 Quick Start

```bash
# Clone and setup
git clone https://github.com/workflow-app/workflow-app.git
cd workflow-app
make install

# Start development
make dev

# Run tests
make test
```

## 🛠️ Development Workflow

### 1. Feature Development

```bash
# Create feature branch
git checkout -b feature/your-feature

# Make changes and test
make test

# Format and lint
make format
make lint

# Commit changes
git add .
git commit -m "feat: add new feature"
```

### 2. Code Quality

```bash
# Run all checks
make check

# Type checking
make typecheck

# Run specific tests
pnpm test path/to/test.spec.ts

# Watch mode for TDD
pnpm test:watch
```

### 3. Building

```bash
# Build all packages
make build

# Build specific package
pnpm build:api
pnpm build:web
pnpm build:worker
```

## 📝 Code Standards

### TypeScript Guidelines
- **Strict Mode**: Always enabled
- **Interfaces**: Prefer over type aliases
- **Naming**: PascalCase for types, camelCase for variables
- **Imports**: Organized by external/internal

### File Structure
```
src/
├── entity/        # Domain entities
├── usecase/       # Business logic
├── repository/    # Data access
├── services/      # External services
├── routes/        # HTTP endpoints
└── config/        # Configuration
```

### Commit Convention
```
type(scope): description

Types: feat, fix, docs, style, refactor, test, chore
Example: feat(api): add user authentication
```

## 🔧 Common Tasks

### Adding a New API Endpoint

1. **Define TypeSpec Model**
```typescript
// src/typespec/models/example.tsp
model ExampleRequest {
  name: string;
  value: number;
}
```

2. **Create Use Case**
```typescript
// src/usecase/example/example.usecase.ts
export class ExampleUseCase {
  async execute(data: ExampleRequest): Promise<ExampleResponse> {
    // Business logic
  }
}
```

3. **Register in Container**
```typescript
// src/config/container.ts
container.register('ExampleUseCase', ExampleUseCase);
```

4. **Create Route**
```typescript
// src/routes/example.route.ts
router.post('/example', async (c) => {
  const useCase = container.get('ExampleUseCase');
  const result = await useCase.execute(c.req.json());
  return c.json(result);
});
```

### Adding a New Node Type

1. **Create Node Package**
```bash
mkdir packages/nodes/my-node
cd packages/nodes/my-node
pnpm init
```

2. **Implement Node Interface**
```typescript
import { BaseNode } from '@workflow-app/node-core';

export class MyNode extends BaseNode {
  async execute(inputs: NodeInputs): Promise<NodeOutput> {
    // Implementation
  }
}
```

3. **Add Tests**
```typescript
describe('MyNode', () => {
  it('should process inputs correctly', async () => {
    const node = new MyNode();
    const result = await node.execute(inputs);
    expect(result).toEqual(expected);
  });
});
```

### Database Changes

1. **Create Migration**
```sql
-- scripts/migrations/001_add_table.sql
CREATE TABLE IF NOT EXISTS my_table (
  id UUID PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

2. **Apply Migration**
```bash
# Local development
make db:migrate

# Production
make gcp-db-apply
```

## 🐛 Debugging

### VS Code Configuration

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "type": "node",
      "request": "launch",
      "name": "Debug API",
      "runtimeExecutable": "pnpm",
      "runtimeArgs": ["dev:api"],
      "skipFiles": ["<node_internals>/**"],
      "console": "integratedTerminal"
    }
  ]
}
```

### Logging

```typescript
import { logger } from '@workflow-app/shared';

// Structured logging
logger.info('Processing request', {
  requestId: '123',
  userId: 'abc',
  action: 'create_workflow'
});

// Error logging
logger.error('Failed to process', {
  error: err.message,
  stack: err.stack
});
```

## 📊 Performance Profiling

### CPU Profiling
```bash
# Start with profiling
NODE_OPTIONS="--inspect" pnpm dev:api

# Open Chrome DevTools
chrome://inspect
```

### Memory Analysis
```bash
# Heap snapshot
NODE_OPTIONS="--expose-gc --inspect" pnpm dev:api

# In Chrome DevTools
# Memory tab → Take heap snapshot
```

## 🧪 Testing

### Unit Tests
```bash
# Run all unit tests
pnpm test:unit

# With coverage
pnpm test:coverage
```

### Integration Tests
```bash
# Run integration tests
pnpm test:integration

# Specific test file
pnpm test tests/integration/api.test.ts
```

### E2E Tests
```bash
# Run E2E tests
pnpm test:e2e

# With UI
pnpm test:e2e:ui
```

## 📦 Dependencies

### Adding Dependencies
```bash
# Add to specific workspace
pnpm add package-name --filter @workflow-app/api

# Add dev dependency
pnpm add -D package-name --filter @workflow-app/web

# Add to root
pnpm add -D package-name -w
```

### Updating Dependencies
```bash
# Check outdated
pnpm outdated

# Update all
pnpm update

# Update specific
pnpm update package-name
```

## 🔒 Security

### Environment Variables
```bash
# Never commit .env files
# Use example files
cp .env.example .env

# For production, use Secret Manager
gcloud secrets create api-key --data-file=key.txt
```

### Security Scanning
```bash
# Audit dependencies
pnpm audit

# Fix vulnerabilities
pnpm audit fix
```

## 📚 Resources

### Internal Documentation
- [Architecture Overview](../02-architecture/README.md)
- [API Documentation](api-reference.md)
- [Deployment Guide](../04-deployment/README.md)

### External Resources
- [TypeScript Documentation](https://www.typescriptlang.org/docs/)
- [Hono Framework](https://hono.dev/)
- [React Documentation](https://react.dev/)
- [Google Cloud Platform](https://cloud.google.com/docs)

---

For more details, explore the specific documentation sections or check the source code.