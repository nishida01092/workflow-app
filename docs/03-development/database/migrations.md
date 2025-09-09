# Database Migration Guide

## Overview

This guide explains how to manage database migrations for the workflow-app project. The migration system is simplified with a unified script that handles all migration tasks.

## Quick Start

```bash
# Check migration status
make gcp-db-migrate-status

# Create a new migration from schema changes
make gcp-db-migrate-create

# Run pending migrations
make gcp-db-migrate

# Setup IAM authentication for your user
make gcp-db-setup-iam
```

## Migration Script

The migration management is handled by `scripts/migrate.sh`, which provides:

- **Automatic dependency checking** (gcloud, cloud-sql-proxy, psql)
- **Cloud SQL proxy management** (automatic start/stop)
- **Environment switching** (dev/prod)
- **IAM and password authentication support**
- **Permission management**

## Available Commands

### Basic Commands

| Command | Description | Example |
|---------|-------------|---------|
| `make gcp-db-migrate-status` | Check current migration status | `make gcp-db-migrate-status` |
| `make gcp-db-migrate-create` | Generate new migration from schema | `make gcp-db-migrate-create` |
| `make gcp-db-migrate` | Run pending migrations | `ENVIRONMENT=dev make gcp-db-migrate` |
| `make gcp-db-migrate-rollback` | Rollback last migration | `make gcp-db-migrate-rollback` |
| `make gcp-db-migrate-reset` | Reset database (WARNING: deletes all data) | `make gcp-db-migrate-reset` |

### IAM Authentication

| Command | Description | Example |
|---------|-------------|---------|
| `make gcp-db-setup-iam` | Setup IAM auth for current user | `make gcp-db-setup-iam` |
| `make gcp-db-grant-iam` | Grant permissions to specific user | `make gcp-db-grant-iam USER=email@example.com` |

### Direct Script Usage

```bash
# Run with different environment
ENVIRONMENT=prod ./scripts/migrate.sh run

# Get help
./scripts/migrate.sh help

# Run with IAM authentication
./scripts/migrate.sh run-iam
```

## Workflow Examples

### 1. First-time Setup (IAM User)

```bash
# 1. Ensure your email is in Terraform's cloudsql_iam_users
# 2. Run Terraform apply
# 3. Setup IAM authentication
make gcp-db-setup-iam

# 4. Now you can run migrations with IAM
./scripts/migrate.sh run-iam
```

### 2. Schema Change Workflow

```bash
# 1. Modify schema in apps/api/src/repository/schema/
# 2. Generate migration
make gcp-db-migrate-create

# 3. Review generated migration file
ls -la apps/api/src/repository/migrations/

# 4. Run migration
make gcp-db-migrate
```

### 3. Development Workflow

```bash
# Check current status
make gcp-db-migrate-status

# Make schema changes and generate migration
make gcp-db-migrate-create

# Test migration locally (if needed)
make gcp-db-migrate

# If issues, rollback
make gcp-db-migrate-rollback
```

### 4. Production Deployment

```bash
# Always test in dev first
ENVIRONMENT=dev make gcp-db-migrate-status
ENVIRONMENT=dev make gcp-db-migrate

# Then apply to production
ENVIRONMENT=prod make gcp-db-migrate-status
ENVIRONMENT=prod make gcp-db-migrate
```

## Environment Variables

- `ENVIRONMENT`: Target environment (dev/prod), defaults to `dev`
- Example: `ENVIRONMENT=prod make gcp-db-migrate`

## Troubleshooting

### Common Issues

1. **"Cloud SQL instance not found"**
   - Check environment variable: `echo $ENVIRONMENT`
   - Verify instance exists: `gcloud sql instances list`

2. **"Permission denied for database"**
   - Run: `make gcp-db-grant-iam USER=your-email@example.com`
   - Ensure user is in Terraform's `cloudsql_iam_users`

3. **"Cloud SQL proxy failed to start"**
   - Check if port is in use: `lsof -i :5433`
   - Kill existing proxy: `pkill -f cloud-sql-proxy`

4. **"Migration file has SQLite syntax"**
   - Regenerate migrations for PostgreSQL
   - Check `drizzle.config.ts` dialect is set to `postgresql`

### Manual Proxy Connection

If automated script fails, connect manually:

```bash
# Start proxy
cloud-sql-proxy --port 5433 workflow-app:asia-northeast1:workflow-app-dev-db &

# Get password
gcloud secrets versions access latest --secret=workflow-app-dev-db-password

# Connect with psql
PGPASSWORD=<password> psql "postgresql://workflow-app-app@localhost:5433/workflow-app?sslmode=disable"
```

## Migration File Management

### Location
- Migration files: `apps/api/src/repository/migrations/`
- Schema files: `apps/api/src/repository/schema/`

### Naming Convention
- Files are auto-named: `0000_[adjective]_[noun].sql`
- Example: `0000_petite_reavers.sql`

### Important Notes
- Never edit migration files after they've been run in production
- Always review generated migrations before running
- Keep migrations small and focused
- Test migrations in dev environment first

## Best Practices

1. **Always backup before major migrations**
   ```bash
   gcloud sql backups create --instance=workflow-app-prod-db
   ```

2. **Use transactions for complex migrations**
   - Drizzle handles this automatically

3. **Monitor after migration**
   ```bash
   make gcp-logs-api
   ```

4. **Document breaking changes**
   - Add comments in migration files
   - Update this guide if needed

## Security

- IAM authentication is preferred for individual developers
- Service accounts use password authentication
- All passwords are stored in Google Secret Manager
- Never commit credentials to git

## Related Documentation

- [Deployment Guide](./deployment/deployment-guide.md)
- [API Architecture](./architecture/api-clean-architecture.md)
- [Technical Specifications](./technical-specifications.md)