# 🚀 Quick Start Guide for Workflow App Infrastructure

This guide helps new team members and self-hosters quickly set up the Workflow App infrastructure on Google Cloud Platform.

## 📋 Prerequisites

Before starting, ensure you have the following installed:

1. **Google Cloud SDK** - [Install Guide](https://cloud.google.com/sdk/docs/install)
2. **Terraform >= 1.10.0** - [Download](https://www.terraform.io/downloads)
3. **Make** - Usually pre-installed on Unix/Linux/macOS
4. **A Google Cloud Project** - [Create one](https://console.cloud.google.com/projectcreate)

## 🎯 Quick Setup (5 minutes)

For the fastest setup experience, use our interactive wizard:

```bash
# Clone the repository
git clone https://github.com/your-org/workflow-app.git
cd workflow-app/infrastructure/terraform/main

# Run the setup wizard
make quick-setup
```

The wizard will:
1. ✅ Check prerequisites
2. ✅ Authenticate with Google Cloud
3. ✅ Enable required APIs
4. ✅ Create state storage
5. ✅ Generate configuration
6. ✅ Save to Secret Manager
7. ✅ Initialize Terraform

## 📝 Manual Setup (if preferred)

If you prefer manual setup or need to customize:

### Step 1: Authenticate with GCP
```bash
make gcp-auth
```

### Step 2: Set your project ID
```bash
export PROJECT_ID=your-project-id
```

### Step 3: Enable required APIs
```bash
make enable-apis
```

### Step 4: Create state bucket
```bash
make create-state-bucket
```

### Step 5: Generate configuration
```bash
# For development environment
make generate-tfvars ENV=dev

# For production environment
make generate-tfvars ENV=prod
```

### Step 6: Save to Secret Manager
```bash
make save-tfvars ENV=dev
```

### Step 7: Initialize Terraform
```bash
make secret-init ENV=dev
```

## 🏗️ Deploy Infrastructure

Once setup is complete:

```bash
# Review what will be created
make secret-plan ENV=dev

# Deploy the infrastructure
make secret-apply ENV=dev
```

## 🔧 Configuration Options

### Environment Types

| Environment | Purpose | Resources | Cost |
|------------|---------|-----------|------|
| **dev** | Development/Testing | Minimal, scale-to-zero | ~$50/month |
| **prod** | Production | High availability, auto-scaling | ~$500/month |

### Key Configuration Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `project_id` | Your GCP project ID | `my-project-123` |
| `app_name` | Your application name | `myapp` |
| `domain_name` | Your domain (optional) | `example.com` |
| `region` | GCP region | `us-central1` |

## 🎯 Common Commands

```bash
# For new team members
make onboard              # Alias for quick-setup

# Check prerequisites
make check-prerequisites

# View current configuration
make show-tfvars ENV=dev

# Edit configuration
make edit-tfvars ENV=dev

# Switch environments
make switch-env ENV=prod

# Destroy infrastructure (careful!)
make secret-destroy ENV=dev
```

## 🌍 Regional Considerations

### Recommended Regions by Location

| Your Location | Recommended Region | Latency |
|--------------|-------------------|---------|
| Asia (Tokyo) | `asia-northeast1` | Lowest |
| Asia (Singapore) | `asia-southeast1` | Low |
| US West | `us-west1` | Lowest |
| US East | `us-east1` | Lowest |
| Europe | `europe-west1` | Lowest |

## 💰 Cost Estimation

### Development Environment
- **Cloud Run**: ~$0 (scale to zero)
- **Cloud SQL**: ~$10/month (f1-micro)
- **Storage**: ~$5/month
- **Total**: ~$15-50/month

### Production Environment
- **Cloud Run**: ~$100-200/month
- **Cloud SQL**: ~$150/month
- **Storage**: ~$20/month
- **Load Balancer**: ~$25/month
- **Total**: ~$300-500/month

## 🔒 Security Notes

1. **Secrets Management**: All sensitive data is stored in Google Secret Manager
2. **No .env files**: Configuration is injected at runtime
3. **IAM**: Principle of least privilege is enforced
4. **Network**: Private VPC for database connections

## 🆘 Troubleshooting

### Authentication Issues
```bash
# Re-authenticate
gcloud auth login
gcloud config set project PROJECT_ID
```

### API Not Enabled
```bash
# Enable specific API
gcloud services enable SERVICE_NAME.googleapis.com
```

### Terraform State Issues
```bash
# Reinitialize
make clean
make secret-init ENV=dev
```

### Secret Access Issues
```bash
# Test Secret Manager connection
make test-secret ENV=dev
```

## 📚 Next Steps

After infrastructure is deployed:

1. **Deploy Application Code**
   ```bash
   # From project root
   make gcp-deploy
   ```

2. **Set up monitoring** (if production)
   ```bash
   # Monitoring is auto-enabled for prod
   ```

3. **Configure DNS** (if using custom domain)
   - Point your domain to the Load Balancer IPs
   - Or use Cloudflare (configured in tfvars)

## 🤝 Getting Help

- **Documentation**: See [README.md](README.md)
- **Architecture**: See [/docs/architecture/](../../../docs/architecture/)
- **Issues**: Open an issue on GitHub
- **Logs**: `gcloud logging read`

## ⚡ Quick Reference

```bash
# Complete setup for new users
make quick-setup

# Daily workflow
make secret-plan ENV=dev    # Review changes
make secret-apply ENV=dev   # Apply changes

# Team collaboration
make show-tfvars ENV=dev    # View config
make edit-tfvars ENV=dev    # Edit config
```

---

**Time to Production**: With this guide, you should have a working infrastructure in under 30 minutes! 🎉