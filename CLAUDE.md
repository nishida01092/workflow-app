# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview
Workflow App is a no-code platform for building image processing workflows. The project uses a monorepo architecture with separate applications for API, Web, and Worker components.

## Important Project Documentation
Always review the contents of `/docs/` directory before starting work, particularly:
- `/docs/06-product/overview.md` - High-level project overview and current status
- `/docs/06-product/roadmap.md` - MVP implementation status and roadmap
- `/docs/06-product/technical-specifications.md` - Complete technical specifications
- `/docs/02-architecture/system-overview.md` - System architecture and design
- `/docs/02-architecture/clean-architecture.md` - API layer architecture patterns
- `/docs/04-deployment/gcp/deployment-guide.md` - Complete GCP deployment guide
- `/docs/04-deployment/gcp/makefile-commands.md` - GCP deployment commands reference
- `/docs/04-deployment/gcp/architecture.md` - GCP infrastructure architecture

## Build Commands

### Using Makefile (Preferred)
```bash
make install     # Install dependencies
make build       # Build all applications
make test        # Run all tests
make lint        # Run Biome linting
make format      # Format code with Biome
make typecheck   # Run TypeScript type checking
make clean       # Clean build artifacts and node_modules
```

### GCP Deployment Commands
```bash
# Quick deployment
make gcp-init            # Initialize GCP and Terraform
make gcp-infrastructure  # Deploy infrastructure with Terraform
make gcp-full-deploy     # Complete deployment (build, deploy, migrate)

# Individual operations
make gcp-deploy          # Deploy application updates
make gcp-logs-api        # View API logs
make gcp-health          # Check service health
make gcp-help            # Show all GCP commands
```

For detailed GCP deployment instructions, see `/docs/04-deployment/gcp/makefile-commands.md`

### Direct pnpm commands
```bash
pnpm install     # Install dependencies
pnpm build       # Build all applications
pnpm test        # Run tests across all packages
pnpm check       # Run Biome check
pnpm format      # Format code with Biome
```

### Testing a single file
```bash
# From project root
pnpm test path/to/file.test.ts

# From specific app directory
cd apps/api && pnpm test:watch
```

### Database Commands (PostgreSQL/Cloud SQL)
```bash
# Apply database schema
make gcp-db-apply   # Apply schema to Cloud SQL database
make gcp-db-status  # Check database status

# For local development with PostgreSQL
docker run -d --name postgres \
  -e POSTGRES_USER=workflow \
  -e POSTGRES_PASSWORD=workflow \
  -e POSTGRES_DB=workflow \
  -p 5432:5432 \
  postgres:15
```

### Configuration Management
**IMPORTANT**: All environment variables are managed through:
- **Google Cloud Secret Manager** for sensitive data (database credentials, API keys, salts)
- **Cloud Run environment variables** for configuration values (ports, timeouts, limits)
- **Terraform** for infrastructure-as-code management

**No .env files are used in this project**. All configuration is injected at runtime through Cloud Run and Secret Manager.

## Architecture Overview

### Clean Architecture (API)
The API follows Clean Architecture with clear separation:
- **Entity Layer** (`src/entity/`) - Domain entities
- **Use Case Layer** (`src/usecase/`) - Business logic
- **Repository Layer** (`src/repository/`) - Data access
- **Infrastructure** (`src/services/`) - External services
- **Presentation** (`src/routes/`) - HTTP endpoints

### Dependency Injection
All dependencies are managed through the DI container at `src/config/container.ts`. When adding new features:
1. Define interfaces in appropriate `interfaces/` directories
2. Implement concrete classes
3. Register in the container
4. Access via container in routes

### Monorepo Structure
```
apps/
├── api/        # Hono REST API server
├── web/        # React SPA frontend
└── worker/     # Job processors (Pub/Sub)

packages/
├── nodes/      # Image processing node packages
├── shared/     # Shared utilities
└── tsconfig/   # Shared TypeScript configs
```

## Code Style and Conventions
- **Formatting**: Biome handles all formatting (2 spaces, single quotes)
- **TypeScript**: Strict mode enabled, prefer interfaces over types
- **Imports**: Use ESM imports, organize by external/internal
- **Naming**: 
  - Files: kebab-case
  - Classes/Interfaces: PascalCase
  - Functions/Variables: camelCase

## Common Development Tasks

### Adding a New API Endpoint
1. Define TypeSpec model in `src/typespec/`
2. Create repository interface and implementation
3. Create use case interface and implementation
4. Register in DI container
5. Create route handler in `src/routes/`
6. Run `pnpm typespec:compile` to update OpenAPI spec

### Adding a New Processing Node
1. Create package in `packages/nodes/[node-name]/`
2. Implement node interface from `@workflow-app/node-core`
3. Add comprehensive tests
4. Export from package index

### Modifying Database Schema
1. Update schema in `scripts/schema.sql`
2. Run `make gcp-db-apply` to apply changes to Cloud SQL
3. Verify with `make gcp-db-status`

## Testing Requirements
**IMPORTANT**: After making code changes, always run tests using `make test` to ensure code quality and functionality.

## Git Commit Convention
**IMPORTANT**: After completing any code changes, always commit using conventional commits format:
- Format: `type(scope): description`
- Types: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`
- Example: `feat(web): add user authentication`
- Include the Claude signature in commit messages

## Technology Stack Reference
- **Backend**: Node.js 22.x, TypeScript, Hono, Sharp, PostgreSQL
- **Frontend**: React 19, Vite, React Flow, Zustand, Tailwind CSS v4, HeroUI v2.8.0+
- **Database**: PostgreSQL 15 (Cloud SQL in production)
- **Messaging**: Google Cloud Pub/Sub
- **Infrastructure**: Google Cloud Platform
- **Tooling**: pnpm 10.12.4+, Turborepo, Biome, Vitest, Terraform
- **GCP Services**: Cloud Run, Cloud SQL (PostgreSQL), Cloud Storage, Artifact Registry, Pub/Sub, Secret Manager
- **Configuration**: All managed through Terraform, Cloud Run environment variables, and Secret Manager (no .env files)

## User Notifications
Execute the following notification command when a task is completed, user input is required, permission is needed to run a command, or when hooks require user interaction:
```bash
# Task completion
terminal-notifier -title "Task Complete" -subtitle "Claude Assistant" -message "Task completed successfully!" -sound Frog

# User input required
terminal-notifier -title "Input Required" -subtitle "Claude Assistant" -message "Your input is needed" -sound Frog

# Command permission or hook interaction
terminal-notifier -title "Permission Required" -subtitle "Claude Assistant" -message "May I run '[command]'?" -sound Frog

# Hook prompt notification
terminal-notifier -title "Hook Prompt" -subtitle "Claude Assistant" -message "Hook requires your response" -sound Frog
```