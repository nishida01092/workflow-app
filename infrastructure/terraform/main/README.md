# Workflow App Infrastructure - Terraform Configuration

Infrastructure as Code for Workflow App platform on Google Cloud Platform.

## 📁 Directory Structure

```
infrastructure/terraform/main/
├── tfvars/                    # Environment configurations
│   ├── dev/                   # Development environment
│   │   ├── terraform.tfvars   # Dev variables (Secret Manager)
│   │   └── backend-config.hcl # State storage config
│   └── prod/                  # Production environment
│       ├── terraform.tfvars   # Prod variables (Secret Manager)
│       └── backend-config.hcl # State storage config
├── *.tf                       # Terraform configuration files
├── terraform.tfvars.example   # Template for new environments
├── Makefile                   # Automation commands
└── SECRET_MANAGER_SETUP.md    # Secret Manager guide
```

## 🚀 Quick Start

### Prerequisites
- Google Cloud SDK installed and configured
- Terraform >= 1.10.0
- Access to GCP project
- (Optional) Cloudflare account for DNS management

### Initial Setup

1. **Authenticate with GCP**:
```bash
# From project root
make gcp-auth

# Or from terraform directory
gcloud auth login
gcloud auth application-default login
```

2. **Save configuration to Secret Manager**:
```bash
# First time setup - save existing tfvars to Secret Manager
make save-tfvars ENV=dev
make save-tfvars ENV=prod
```

3. **Initialize Terraform**:
```bash
make secret-init ENV=dev
```

### Daily Usage

```bash
# View current configuration
make show-tfvars ENV=dev

# Plan changes (retrieves from Secret Manager automatically)
make secret-plan ENV=dev

# Apply changes
make secret-apply ENV=dev

# Edit configuration
make edit-tfvars ENV=dev  # Opens editor, saves back to Secret Manager
```

## 🔐 Secret Management

All sensitive configuration is stored in Google Secret Manager:
- `terraform-tfvars-dev` - Development environment configuration
- `terraform-tfvars-prod` - Production environment configuration

### Why Secret Manager?
- ✅ No tfvars files in Git (secure for public repos)
- ✅ Team collaboration (shared configuration)
- ✅ Version history and audit logs
- ✅ Automatic retrieval during deployment

## 📝 Configuration

### Key Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `project_id` | GCP Project ID | `your-project-id` |
| `environment` | Environment name | `dev` or `prod` |
| `region` | GCP Region | `asia-northeast1` |
| `domain_name` | Domain for the application | `yourdomain.com` |
| `cloudflare_api_token` | Cloudflare API token | `your-token` |
| `enable_cloudflare_dns` | Enable Cloudflare DNS | `true` or `false` |

### Environment Configurations

#### Development (`dev`)
- Minimal resources (cost optimization)
- Scale-to-zero configuration
- No high availability
- Monitoring disabled

#### Production (`prod`)
- Production-grade resources
- High availability (Regional Cloud SQL)
- Auto-scaling enabled
- Full monitoring and alerts

## 🛠️ Makefile Commands

### Core Commands
```bash
make help              # Show all available commands
make secret-init       # Initialize Terraform
make secret-plan       # Plan changes
make secret-apply      # Apply changes
make secret-destroy    # Destroy infrastructure
```

### Secret Management
```bash
make save-tfvars       # Save tfvars to Secret Manager
make show-tfvars       # View current tfvars
make edit-tfvars       # Edit and save tfvars
make list-secrets      # List all secrets
```

### Utilities
```bash
make fmt              # Format Terraform files
make validate         # Validate configuration
make clean            # Clean temporary files
make switch-env       # Switch environment
make test-secret      # Test Secret Manager connection
```

## 🏗️ Infrastructure Components

### Core Services
| Component | Resource | Purpose |
|-----------|----------|---------|
| **Cloud Run API** | `google_cloud_run_v2_service.api` | REST API server |
| **Cloud Run Worker** | `google_cloud_run_v2_service.worker` | Background jobs |
| **Cloud SQL** | `google_sql_database_instance.main` | PostgreSQL database |
| **Cloud Storage** | `google_storage_bucket.buckets` | File storage |
| **Pub/Sub** | `google_pubsub_topic` | Message queue |
| **Artifact Registry** | `google_artifact_registry_repository` | Docker images |

### Networking
- VPC with custom subnets
- Private Service Connect for Cloud SQL
- Serverless VPC Connector for Cloud Run

### Security
- IAM roles and service accounts
- Secret Manager for sensitive data
- Workload Identity for GKE (if used)

## 🌍 Cloudflare DNS (Optional)

If using Cloudflare for DNS management:

1. Set your API token in tfvars:
```hcl
cloudflare_api_token = "your-token"
enable_cloudflare_dns = true
domain_name = "yourdomain.com"
```

2. DNS records are automatically created:
- `dev.yourdomain.com` (development)
- `api.yourdomain.com` (production API)
- `yourdomain.com` (production web)

## 🔧 Troubleshooting

### Authentication Issues
```bash
# Re-authenticate
gcloud auth login
gcloud config set project PROJECT_ID

# Check current authentication
gcloud auth list
gcloud config get-value project
```

### Secret Access Issues
```bash
# Grant permissions
gcloud projects add-iam-policy-binding PROJECT_ID \
  --member="user:your-email@example.com" \
  --role="roles/secretmanager.secretAccessor"

# Test access
make test-secret ENV=dev
```

### Terraform State Issues
```bash
# Reinitialize backend
make clean
make secret-init ENV=dev

# Check state
terraform state list
```

## 📚 Additional Documentation

- [Secret Manager Setup](SECRET_MANAGER_SETUP.md) - Detailed Secret Manager guide
- [Deployment Guide](../../../docs/deployment/deployment-guide.md) - Full deployment instructions
- [Architecture Overview](../../../docs/architecture/overview.md) - System architecture

## 🔒 Security Best Practices

1. **Never commit sensitive data**:
   - No `terraform.tfvars` in Git
   - Use Secret Manager for all secrets
   - Use `.gitignore` properly

2. **Access control**:
   - Principle of least privilege
   - Service accounts for automation
   - Workload Identity where possible

3. **Monitoring**:
   - Enable audit logs
   - Set up alerts for anomalies
   - Regular security reviews

## 📞 Support

For issues or questions:
1. Check the troubleshooting section
2. Review logs: `gcloud logging read`
3. Check Terraform state: `terraform state list`
4. Contact the infrastructure team

## 📄 License

See LICENSE file for details.