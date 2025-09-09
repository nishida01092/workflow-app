# GCP Deployment Makefile Commands

## Overview

This document describes the GCP-related commands available in the Makefile for deploying workflow-app to Google Cloud Platform.

## Usage

### Setting Environment Variables

Before using the GCP commands, set these environment variables:

```bash
# Required
export GCP_PROJECT_ID="workflow-app"

# Optional (with defaults)
export GCP_REGION="asia-northeast1"        # default: asia-northeast1
export GCP_ZONE="asia-northeast1-a"        # default: asia-northeast1-a  
export ENVIRONMENT="dev"                   # default: dev
```

Alternatively, you can pass them directly to make:

```bash
make gcp-setup GCP_PROJECT_ID=workflow-app
```

## Quick Start

### First Time Setup

```bash
# 1. Initialize GCP and Terraform
make gcp-init

# 2. Deploy infrastructure
make gcp-infrastructure

# 3. Deploy application
make gcp-full-deploy
```

## Command Reference

### Authentication & Setup

| Command | Description |
|---------|-------------|
| `make gcp-auth` | Authenticate with Google Cloud |
| `make gcp-setup` | Setup GCP project and enable APIs |
| `make gcp-init` | Complete initialization (auth + setup + terraform init) |

### Terraform Infrastructure

| Command | Description |
|---------|-------------|
| `make tf-init` | Initialize Terraform |
| `make tf-plan` | Plan Terraform changes |
| `make tf-apply` | Apply Terraform changes |
| `make tf-destroy` | Destroy Terraform infrastructure |
| `make tf-output` | Show Terraform outputs |
| `make gcp-infrastructure` | Alias for tf-apply |

### Docker & Deployment

| Command | Description |
|---------|-------------|
| `make gcp-docker-auth` | Configure Docker for Artifact Registry |
| `make gcp-docker-build` | Build and push Docker images |
| `make gcp-deploy-api` | Deploy API to Cloud Run |
| `make gcp-deploy-worker` | Deploy Worker to Cloud Run |
| `make gcp-deploy` | Build and deploy all services |
| `make gcp-full-deploy` | Complete deployment (build, deploy, migrate, verify) |

### Database

| Command | Description |
|---------|-------------|
| `make gcp-db-proxy` | Start Cloud SQL Proxy (run in separate terminal) |
| `make gcp-db-migrate` | Run database migrations on Cloud SQL |

### Monitoring & Logs

| Command | Description |
|---------|-------------|
| `make gcp-logs-api` | View API logs |
| `make gcp-logs-worker` | View Worker logs |
| `make gcp-logs-errors` | View error logs from all services |
| `make gcp-health` | Check API health endpoint |

### Utilities

| Command | Description |
|---------|-------------|
| `make gcp-help` | Show GCP-specific commands |
| `make gcp-clean` | Clean up all GCP resources |

## Common Workflows

### Initial Deployment

```bash
# Set your project ID
export GCP_PROJECT_ID="workflow-app"

# Run complete setup
make gcp-init
make gcp-infrastructure
make gcp-full-deploy
```

### Update Application Code

```bash
# After making code changes
make gcp-deploy
```

### View Logs

```bash
# View API logs
make gcp-logs-api

# View only errors
make gcp-logs-errors
```

### Database Operations

```bash
# In terminal 1: Start proxy
make gcp-db-proxy

# In terminal 2: Run migrations
make gcp-db-migrate
```

### Cleanup

```bash
# Destroy all resources
make gcp-clean
```

## Troubleshooting

### Cannot authenticate

```bash
# Re-authenticate
make gcp-auth
```

### Terraform state issues

```bash
# Re-initialize Terraform
cd infrastructure/terraform/main
rm -rf .terraform
make tf-init
```

### Database connection fails

```bash
# Check if proxy is running
make gcp-db-proxy

# In another terminal
make gcp-db-migrate
```

## Tips

1. **Check current settings**:
   ```bash
   make gcp-help
   ```

2. **View infrastructure outputs**:
   ```bash
   make tf-output
   ```

3. **Different environments**:
   ```bash
   make gcp-deploy ENVIRONMENT=staging
   make gcp-deploy ENVIRONMENT=prod
   ```

4. **Parallel terminals**:
   - Terminal 1: `make gcp-db-proxy` (keep running)
   - Terminal 2: `make gcp-db-migrate`
   - Terminal 3: `make gcp-logs-api`