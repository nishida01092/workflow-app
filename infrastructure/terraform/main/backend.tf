# This file configures the Terraform backend
# Using Google Cloud Storage (GCS) for state management
# Backend configuration is dynamically loaded via -backend-config flag

terraform {
  backend "gcs" {
    # Configuration is provided via backend-config files:
    # - tfvars/dev/backend-config.hcl
    # - tfvars/prod/backend-config.hcl
  }
}