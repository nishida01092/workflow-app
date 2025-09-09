# Getting Started with workflow-app

This guide will help you get up and running with workflow-app development.

## Prerequisites

Before you begin, ensure you have the following installed:

- **Node.js** 22.x or higher
- **pnpm** 10.12.4 or higher
- **Docker** and **Docker Compose**
- **Git**

## Initial Setup

### 1. Clone the Repository

```bash
git clone https://github.com/workflow-app/workflow-app.git
cd workflow-app
```

### 2. Install Dependencies

```bash
pnpm install
```

This will install all dependencies for the monorepo, including all apps and packages.

### 3. Start Development Services

```bash
make dev
```

This command will:
- Start PostgreSQL using Docker Compose (if needed)
- Initialize development environment
- Wait for services to be healthy
- Create a `.env` file from `.env.example` if it doesn't exist

Alternatively, you can run the complete setup with:
```bash
make setup  # Installs dependencies and starts services
```

### 5. Run Development Servers

```bash
make start
# or
pnpm dev
```

This will start:
- API server on http://localhost:3100
- Web frontend on http://localhost:5173
- Worker processes for job processing

## Project Structure Overview

```
workflow-app/
├── apps/              # Applications
│   ├── api/          # Backend API (Hono, Clean Architecture)
│   ├── web/          # Frontend (React SPA)
│   └── worker/       # Job processor (Google Cloud Pub/Sub)
├── packages/          # Shared packages
│   ├── node-core/    # Node interface
│   ├── nodes/        # Processing nodes
│   └── shared/       # Shared utilities
├── infrastructure/    # Infrastructure as Code
│   └── terraform/    # GCP Terraform configs
└── docs/             # Documentation
```

## Common Tasks

### Running Tests

```bash
# Run all tests
make test
# or
pnpm test

# Run tests for a specific package
pnpm test --filter=api

# Run tests in watch mode
pnpm test:watch
```

### Linting and Formatting

```bash
# Run Biome check
make lint
# or
pnpm check

# Format code
make format
# or
pnpm format

# Run type checking
make typecheck
# or
pnpm typecheck
```

### Building the Project

```bash
# Build all packages
make build
# or
pnpm build

# Build specific package
pnpm build --filter=web
```

### Creating a New Package

1. Create a new directory under `packages/` or `apps/`
2. Add a `package.json` with the package configuration
3. Update `pnpm-workspace.yaml` if needed
4. Run `pnpm install` to link the package

### Working with the Database

```bash
# Apply database schema (PostgreSQL on Cloud SQL)
make gcp-db-apply

# Check database status
make gcp-db-status

# For local development with PostgreSQL
docker run -d --name postgres \
  -e POSTGRES_USER=workflow-app \
  -e POSTGRES_PASSWORD=workflow-app \
  -e POSTGRES_DB=workflow-app \
  -p 5432:5432 \
  postgres:15
```

## Environment Variables

Key environment variables (see `.env.example` for all options):

- `NODE_ENV` - Development/production mode
- `DATABASE_URL` - PostgreSQL connection string
- `API_PORT` - API server port
- `LOG_LEVEL` - Logging verbosity

## Troubleshooting

### Services Won't Start

1. Ensure Docker is running
2. Check if port 5432 (PostgreSQL) is available
3. Run `make docker-logs` to check for errors

### Build Errors

1. Clear everything and restart: `make clean && make setup`
2. Or manually clear the build cache: `pnpm clean`
3. Delete node_modules and reinstall: `rm -rf node_modules && pnpm install`
4. Check that you're using the correct Node.js version

### Type Errors

1. Run `pnpm typecheck` to see all type errors
2. Ensure your IDE is using the workspace TypeScript version
3. Restart the TypeScript server in your IDE

## Next Steps

- Read the [Node Development Guide](./node-development.md) to learn how to create processing nodes
- Check the [API Documentation](../api/) for endpoint details
- Review the [Architecture Overview](../architecture/overview.md) for system design

## Getting Help

- Check existing issues on GitHub
- Read the documentation in the `/docs` directory
- Ask questions in discussions or create an issue