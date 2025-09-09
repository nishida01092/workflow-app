# Workflow App

**No-code platform for orchestrating external AI and cloud services** - Build automated image processing workflows without managing infrastructure.

## Overview

Workflow App is a **service orchestration platform** that enables users to create visual workflows connecting external services like Cloudinary, OpenAI, Google Drive, and more. Unlike traditional image processing tools, **Workflow App focuses exclusively on integrating and coordinating external services** through a BYOK (Bring Your Own Key) model. 

**Key Differentiator**: We don't process images on our infrastructure - all operations are delegated to your connected services, ensuring data privacy and leveraging best-in-class AI capabilities.

## Quick Start

### Prerequisites
- Node.js 22.x
- pnpm 10.12.4+
- Docker (for local PostgreSQL)
- Google Cloud SDK (for deployment)

### Installation
```bash
# Install dependencies
make install

# Start local PostgreSQL
docker run -d --name postgres \
  -e POSTGRES_USER=workflow \
  -e POSTGRES_PASSWORD=workflow \
  -e POSTGRES_DB=workflow \
  -p 5432:5432 \
  postgres:15

# Run database migrations
cd apps/api && pnpm db:migrate

# Start development servers
make dev
```

### Available Commands
```bash
make install     # Install dependencies
make build       # Build all applications
make test        # Run all tests
make lint        # Run Biome linting
make format      # Format code with Biome
make typecheck   # Run TypeScript type checking
make clean       # Clean build artifacts
```

## Project Structure
```
apps/
├── api/        # REST API server (Hono)
├── web/        # React frontend
└── worker/     # Background job processor

packages/
├── nodes/      # Image processing nodes
├── shared/     # Shared utilities
└── tsconfig/   # TypeScript configs

infrastructure/
└── terraform/  # GCP infrastructure as code
```

## Documentation
- [Architecture Overview](docs/architecture/overview.md)
- [API Documentation](docs/architecture/api-clean-architecture.md)
- [Deployment Guide](docs/deployment/deployment-guide.md)
- [Implementation Plan](docs/implementation-plan/v0.md)

## Technology Stack
- **Backend**: Node.js, TypeScript, Hono, Drizzle ORM
- **Frontend**: React 19, Vite, React Flow, Tailwind CSS v4
- **Database**: PostgreSQL 15 (Cloud SQL)
- **Infrastructure**: Google Cloud Platform (Cloud Run, Pub/Sub, Storage)
- **Tools**: pnpm, Turborepo, Biome, Vitest, Terraform

## Deployment

### Deployed URLs (Examples)
- **Web Application**: https://app.your-domain.com
- **API Server**: https://api.your-domain.com
- **API Health Check**: https://api.your-domain.com/health

### GCP Quick Deploy
```bash
# Initialize GCP and Terraform
make gcp-init

# Deploy infrastructure
make gcp-infrastructure

# Full deployment (build, deploy, migrate)
make gcp-full-deploy
```

See [Deployment Guide](docs/deployment/deployment-guide.md) for detailed instructions.

## License
MIT