# Database Migrations Guide

## Overview
The workflow-app platform uses a migration-based approach for database schema management to ensure consistent deployments across environments.

## Migration System

### Structure
```
scripts/
├── schema.sql           # Base schema (idempotent)
├── migrations/          # Incremental migrations
│   ├── 001_add_users_table.sql
│   ├── 002_add_indexes.sql
│   ├── 003_add_credentials_table.sql
│   └── 004_add_retry_fields.sql     # Retry mechanism support
├── db.sh               # Legacy database script
└── db-migrate.sh       # New migration script
```

### Migration Tracking
Migrations are tracked in a `migrations` table that records:
- Migration filename
- Applied timestamp
- Ensures migrations are only applied once

## Commands

### Recommended (New)
```bash
# Run all pending migrations
make gcp-db-migrate

# Check migration status
make gcp-db-status

# Or directly with environment
ENVIRONMENT=dev make gcp-db-migrate
ENVIRONMENT=prod make gcp-db-migrate
```

### Legacy (Still Available)
```bash
# Apply schema directly (no tracking)
make gcp-db-apply

# Check database tables
make gcp-db-status-legacy
```

## Migration Files

### Existing Migrations

#### 001_add_users_table.sql
- Adds user authentication tables
- Creates users and sessions tables

#### 002_add_indexes.sql
- Performance indexes for frequently queried fields
- Composite indexes for complex queries

#### 003_add_credentials_table.sql
- External service credentials storage
- Encrypted API keys and tokens

#### 004_add_retry_fields.sql (New)
- **Purpose**: Adds retry mechanism support for workflow execution
- **Tables Modified**: 
  - `execution_steps`: Adds retry tracking columns
- **New Tables**:
  - `execution_step_retries`: Stores retry attempt history
- **Columns Added**:
  - `retry_count`: Number of retry attempts
  - `last_error`: Last error message encountered
  - `next_retry_at`: Scheduled time for next retry
  - `max_retries`: Maximum allowed retries
- **Required For**: Error retry mechanism with exponential backoff

## Migration Best Practices

### 1. Naming Convention
Use numbered prefixes for ordering:
```
001_initial_schema.sql
002_add_users_table.sql
003_add_credentials_table.sql
```

### 2. Migration Content
- Each migration should be idempotent when possible
- Use `CREATE TABLE IF NOT EXISTS`
- Use `DO $$ ... EXCEPTION` blocks for types
- Always include rollback considerations

### 3. PostgreSQL Compatibility
The schema supports PostgreSQL 13+ with proper error handling:
```sql
-- Good: Works on all PostgreSQL versions
DO $$ BEGIN
    CREATE TYPE "status" AS ENUM('active', 'inactive');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Bad: Only works on PostgreSQL 15+
CREATE TYPE IF NOT EXISTS "status" AS ENUM('active', 'inactive');
```

### 4. Foreign Key Constraints
Ensure referenced tables exist before creating foreign keys:
```sql
-- First migration: Create users table
CREATE TABLE IF NOT EXISTS users (...);

-- Second migration: Create table with foreign key
CREATE TABLE IF NOT EXISTS credentials (
    user_id UUID REFERENCES users(id)
);
```

## Deployment Workflow

### Full Deployment (Recommended)
```bash
make gcp-full-deploy
```
This automatically:
1. Builds and pushes Docker images
2. Deploys services to Cloud Run
3. **Runs database migrations**
4. Verifies health checks

### Quick Deployment (No Migrations)
```bash
make gcp-quick-deploy
```
Skips database migrations for faster deployments when schema hasn't changed.

## Troubleshooting

### Connection Issues
```bash
# Manually start proxy
cloud-sql-proxy --port 5433 workflow-app:asia-northeast1:workflow-app-dev-db

# Test connection
PGPASSWORD=$(gcloud secrets versions access latest --secret=workflow-app-dev-db-password) \
  psql -h 127.0.0.1 -p 5433 -U workflow-app-app -d workflow-app
```

### Migration Failures
1. Check migration status:
   ```bash
   make gcp-db-status
   ```

2. View migration history:
   ```sql
   SELECT * FROM migrations ORDER BY applied_at;
   ```

3. Manually apply specific migration:
   ```bash
   PGPASSWORD=... psql ... -f scripts/migrations/003_add_credentials_table.sql
   ```

### Rollback (Manual Process)
Currently, rollbacks must be done manually:
1. Create a rollback SQL script
2. Apply it using psql
3. Remove the migration record from the migrations table

## Security Notes
- Database passwords are stored in Google Secret Manager
- IAM authentication is used for service accounts
- Cloud SQL proxy ensures encrypted connections
- Never commit credentials to the repository