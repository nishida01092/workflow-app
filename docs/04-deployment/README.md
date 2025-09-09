# Deployment Documentation

Complete deployment guides and infrastructure documentation for workflow-app.

## 📚 Contents

### Google Cloud Platform
- **[Architecture](gcp/architecture.md)** - GCP infrastructure design and components
- **[Deployment Guide](gcp/deployment-guide.md)** - Step-by-step GCP deployment instructions
- **[Makefile Commands](gcp/makefile-commands.md)** - Quick reference for GCP deployment commands

### Infrastructure
- **[Cloudflare DNS](cloudflare-dns.md)** - DNS and CDN configuration with Cloudflare
- **[Database Migrations](database-migrations.md)** - Production database migration procedures

## 🚀 Quick Deploy

### One-Command Deployment

```bash
# Complete deployment to GCP
make gcp-full-deploy
```

This command will:
1. Build Docker images
2. Push to Artifact Registry
3. Deploy services to Cloud Run
4. Run database migrations
5. Upload static assets to CDN

## 🏗️ Infrastructure Overview

```
┌─────────────────────────────────────────────────┐
│              Cloudflare DNS/CDN                  │
│                  ↓                               │
│          Google Cloud Platform                   │
│  ┌────────────────────────────────────────────┐ │
│  │          Load Balancer (HTTPS)             │ │
│  └────────────────────────────────────────────┘ │
│                  ↓                               │
│  ┌────────────────────────────────────────────┐ │
│  │              Cloud Run                      │ │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐ │ │
│  │  │   API    │  │   Web    │  │  Worker  │ │ │
│  │  └──────────┘  └──────────┘  └──────────┘ │ │
│  └────────────────────────────────────────────┘ │
│                  ↓                               │
│  ┌────────────────────────────────────────────┐ │
│  │  Cloud SQL │ Pub/Sub │ Storage │ Secrets  │ │
│  └────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────┘
```

## 📋 Deployment Checklist

### Pre-Deployment

- [ ] GCP Project created
- [ ] Billing enabled
- [ ] APIs enabled
- [ ] Service accounts created
- [ ] Terraform initialized

### Deployment Steps

1. **Initialize Infrastructure**
```bash
make gcp-init
make gcp-infrastructure
```

2. **Configure Secrets**
```bash
make gcp-secrets-create
```

3. **Deploy Services**
```bash
make gcp-deploy
```

4. **Verify Deployment**
```bash
make gcp-health
```

## 🔧 Environment Configuration

### Environment Variables

```bash
# Required for deployment
export GCP_PROJECT_ID=your-project-id
export GCP_REGION=asia-northeast1
export ENVIRONMENT=production
```

### Secrets Management

All sensitive data is stored in Google Secret Manager:
- Database credentials
- API keys
- JWT secrets
- OAuth credentials

## 🐳 Docker Deployment

### Building Images

```bash
# Build all images
make docker-build

# Build specific service
docker build -f apps/api/Dockerfile -t workflow-app-api .
docker build -f apps/web/Dockerfile -t workflow-app-web .
docker build -f apps/worker/Dockerfile -t workflow-app-worker .
```

### Running Locally

```bash
# Start all services
docker-compose up

# Start specific service
docker-compose up api
docker-compose up web
docker-compose up worker
```

### Pushing to Registry

```bash
# Authenticate with Artifact Registry
make gcp-docker-auth

# Push images
make gcp-docker-push
```

## 🌍 Multi-Environment Setup

### Development
```bash
ENVIRONMENT=dev make gcp-deploy
```

### Staging
```bash
ENVIRONMENT=staging make gcp-deploy
```

### Production
```bash
ENVIRONMENT=prod make gcp-deploy
```

## 📊 Monitoring & Logging

### View Logs
```bash
# API logs
make gcp-logs-api

# Worker logs
make gcp-logs-worker

# All logs
gcloud logging read "resource.type=cloud_run_revision"
```

### Monitoring Dashboard
```bash
# Open monitoring dashboard
gcloud monitoring dashboards list
gcloud monitoring dashboards describe [DASHBOARD_ID]
```

## 🔄 Continuous Deployment

### GitHub Actions Workflow

```yaml
name: Deploy to GCP
on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: google-github-actions/setup-gcloud@v1
      - run: make gcp-deploy
```

### Cloud Build Configuration

```yaml
steps:
  - name: 'gcr.io/cloud-builders/docker'
    args: ['build', '-t', 'gcr.io/$PROJECT_ID/api', '.']
  - name: 'gcr.io/cloud-builders/docker'
    args: ['push', 'gcr.io/$PROJECT_ID/api']
  - name: 'gcr.io/cloud-builders/gcloud'
    args: ['run', 'deploy', 'api', '--image', 'gcr.io/$PROJECT_ID/api']
```

## 🔐 Security Best Practices

### Network Security
- VPC with private subnets
- Cloud Armor for DDoS protection
- SSL/TLS encryption everywhere
- IAP for admin access

### Access Control
- Service accounts with minimal permissions
- Workload Identity for GKE
- Binary Authorization for containers
- Secret rotation policies

## 💰 Cost Optimization

### Auto-scaling Configuration
```yaml
# Cloud Run auto-scaling
minInstances: 0  # Scale to zero
maxInstances: 10 # Limit maximum
concurrency: 100 # Requests per instance
```

### Resource Limits
```yaml
# Container resources
cpu: '1'
memory: '512Mi'
```

### Cost Monitoring
```bash
# View current costs
gcloud billing accounts list
gcloud billing budgets list

# Set budget alerts
make gcp-budget-create
```

## 🔄 Rollback Procedures

### Quick Rollback
```bash
# Rollback to previous revision
make gcp-rollback-api
make gcp-rollback-worker
```

### Database Rollback
```bash
# Restore from backup
make gcp-db-restore BACKUP_ID=backup-20240101
```

## 🚨 Troubleshooting

### Common Issues

#### Service Won't Start
```bash
# Check logs
make gcp-logs-api

# Check service status
gcloud run services describe api --region=asia-northeast1
```

#### Database Connection Failed
```bash
# Check Cloud SQL status
make gcp-db-status

# Test connection
make gcp-db-connect
```

#### Build Failures
```bash
# Check Cloud Build logs
gcloud builds list --limit=5
gcloud builds log [BUILD_ID]
```

## 📚 Additional Resources

### Internal Documentation
- [Architecture Overview](../02-architecture/README.md)
- [GCP Architecture Details](gcp/architecture.md)
- [Database Migration Guide](database-migrations.md)

### External Resources
- [Cloud Run Documentation](https://cloud.google.com/run/docs)
- [Cloud SQL Documentation](https://cloud.google.com/sql/docs)
- [Terraform Documentation](https://www.terraform.io/docs)

---

For detailed instructions, see the specific deployment guides in this directory.