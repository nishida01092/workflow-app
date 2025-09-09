# Core GCP Variables
variable "project_id" {
  description = "GCP Project ID"
  type        = string
}

variable "region" {
  description = "GCP Region"
  type        = string
  default     = "asia-northeast1"
}

variable "zone" {
  description = "GCP Zone"
  type        = string
  default     = "asia-northeast1-a"
}

variable "environment" {
  description = "Environment name (dev, prod)"
  type        = string
  validation {
    condition     = contains(["dev", "prod"], var.environment)
    error_message = "Environment must be dev or prod."
  }
}

variable "app_name" {
  description = "Application name"
  type        = string
  # No default - must be set in tfvars
}

variable "domain_name" {
  description = "Domain name for the application"
  type        = string
  default     = ""
}

variable "cors_origins" {
  description = "Allowed CORS origins for API (comma-separated)"
  type        = string
  default     = "*"
}

# Cloud Run Configuration
variable "cloud_run_api_config" {
  description = "Cloud Run API service configuration"
  type = object({
    cpu             = string
    memory          = string
    min_instances   = number
    max_instances   = number
    max_concurrency = number
    timeout_seconds = number
  })
  default = {
    cpu             = "1"
    memory          = "2Gi"
    min_instances   = 0
    max_instances   = 10
    max_concurrency = 100
    timeout_seconds = 300
  }
}

variable "cloud_run_worker_config" {
  description = "Cloud Run Worker service configuration"
  type = object({
    cpu             = string
    memory          = string
    min_instances   = number
    max_instances   = number
    max_concurrency = number
    timeout_seconds = number
  })
  default = {
    cpu             = "2"
    memory          = "4Gi"
    min_instances   = 0
    max_instances   = 5
    max_concurrency = 1
    timeout_seconds = 3600
  }
}

# Database Configuration
variable "database_config" {
  description = "Cloud SQL database configuration"
  type = object({
    tier                   = string
    disk_size              = number
    disk_type              = string
    availability_type      = string
    backup_start_time      = string
    point_in_time_recovery = bool
  })
  default = {
    tier                   = "db-f1-micro"
    disk_size              = 10
    disk_type              = "PD_SSD"
    availability_type      = "ZONAL"
    backup_start_time      = "02:00"
    point_in_time_recovery = false
  }
}

# Monitoring Configuration
variable "enable_monitoring" {
  description = "Enable monitoring and alerting"
  type        = bool
  default     = false
}

variable "deploy_cloud_run_services" {
  description = "Deploy Cloud Run services (set to false if container images are not ready)"
  type        = bool
  default     = false
}

variable "alert_email" {
  description = "Email address for alerts"
  type        = string
  default     = ""
}

# Build Configuration
variable "github_repo" {
  description = "GitHub repository in format owner/repo"
  type        = string
  # No default - must be set in tfvars
}

variable "github_branch" {
  description = "GitHub branch to deploy"
  type        = string
  default     = "main"
}

# Cloudflare Variables
variable "cloudflare_api_token" {
  description = "Cloudflare API Token with DNS edit permissions"
  type        = string
  sensitive   = true
  default     = ""
}

variable "enable_cloudflare_dns" {
  description = "Enable Cloudflare DNS management"
  type        = bool
  default     = false
}

variable "enable_cloudflare_proxy" {
  description = "Enable Cloudflare proxy (orange cloud)"
  type        = bool
  default     = false # Disabled by default for Google-managed SSL
}

# Cloud SQL IAM Users
variable "cloudsql_iam_users" {
  description = "List of IAM users to grant Cloud SQL access (email addresses)"
  type        = list(string)
  default     = []
}

# Cloud SQL Authorized Networks
variable "cloudsql_authorized_networks" {
  description = "List of authorized networks for Cloud SQL (leave empty for IAM-only access)"
  type = list(object({
    name  = string
    value = string
  }))
  default = []
}