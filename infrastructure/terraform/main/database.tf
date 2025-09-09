# Random password for database
resource "random_password" "db_password" {
  length  = 32
  special = false # Avoid special characters for simplicity
  upper   = true
  lower   = true
  numeric = true
}

# Cloud SQL Database Instance
resource "google_sql_database_instance" "main" {
  name                = "${local.resource_prefix}-db"
  database_version    = "POSTGRES_15"
  region              = var.region
  deletion_protection = var.environment == "prod" ? true : false

  settings {
    tier                  = var.database_config.tier
    availability_type     = var.database_config.availability_type
    disk_size             = var.database_config.disk_size
    disk_type             = var.database_config.disk_type
    disk_autoresize       = true
    disk_autoresize_limit = var.database_config.disk_size * 2

    database_flags {
      name  = "max_connections"
      value = "200"
    }

    database_flags {
      name  = "shared_buffers"
      value = "32768" # 32MB in KB (suitable for f1-micro)
    }

    database_flags {
      name  = "cloudsql.iam_authentication"
      value = "on"
    }

    backup_configuration {
      enabled                        = true
      start_time                     = var.database_config.backup_start_time
      location                       = var.region
      point_in_time_recovery_enabled = var.database_config.point_in_time_recovery
      transaction_log_retention_days = 7
      backup_retention_settings {
        retained_backups = 30
        retention_unit   = "COUNT"
      }
    }

    ip_configuration {
      ipv4_enabled = true             # Public IP needed for Cloud SQL Auth Proxy
      ssl_mode     = "ENCRYPTED_ONLY" # Require SSL for all connections

      # Explicitly deny all public access - only allow connections via:
      # 1. Cloud SQL Auth Proxy (for local development)
      # 2. Cloud Run with Cloud SQL connector
      # 3. IAM authentication (for Cloud SQL Studio)
      
      # Dynamic authorized_networks block - empty by default
      # When empty, no direct IP access is allowed
      dynamic "authorized_networks" {
        for_each = var.cloudsql_authorized_networks
        content {
          name  = authorized_networks.value.name
          value = authorized_networks.value.value
        }
      }
    }

    insights_config {
      query_insights_enabled  = true
      query_string_length     = 1024
      record_application_tags = true
      record_client_address   = true
    }

    maintenance_window {
      day          = 7 # Sunday
      hour         = 3 # 3 AM
      update_track = "stable"
    }
  }

  # Private service access dependency removed - using public IP
}


# Database
resource "google_sql_database" "main" {
  name     = var.app_name
  instance = google_sql_database_instance.main.name
}

# Database User (password auth)
resource "google_sql_user" "app" {
  name     = "${var.app_name}-app"
  instance = google_sql_database_instance.main.name
  password = random_password.db_password.result
}

# Grant database permissions to app user
resource "null_resource" "grant_db_permissions" {
  depends_on = [
    google_sql_database_instance.main,
    google_sql_database.main,
    google_sql_user.app
  ]

  provisioner "local-exec" {
    command = <<-EOT
      PGPASSWORD='${random_password.db_password.result}' psql \
        -h ${google_sql_database_instance.main.public_ip_address} \
        -U ${google_sql_user.app.name} \
        -d ${google_sql_database.main.name} \
        -c "GRANT ALL PRIVILEGES ON DATABASE ${google_sql_database.main.name} TO \"${google_sql_user.app.name}\";" \
        -c "GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO \"${google_sql_user.app.name}\";" \
        -c "GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO \"${google_sql_user.app.name}\";" \
        -c "ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO \"${google_sql_user.app.name}\";" \
        -c "ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO \"${google_sql_user.app.name}\";" \
        || echo "Note: Initial permissions may need to be set manually"
    EOT
  }

  triggers = {
    user_id = google_sql_user.app.id
  }
}

# IAM Database User for API service
resource "google_sql_user" "api_iam" {
  name     = trimsuffix(google_service_account.cloud_run_api.email, ".gserviceaccount.com")
  instance = google_sql_database_instance.main.name
  type     = "CLOUD_IAM_SERVICE_ACCOUNT"
}

# IAM Database User for Worker service
resource "google_sql_user" "worker_iam" {
  name     = trimsuffix(google_service_account.cloud_run_worker.email, ".gserviceaccount.com")
  instance = google_sql_database_instance.main.name
  type     = "CLOUD_IAM_SERVICE_ACCOUNT"
}

# IAM Database Users for Cloud SQL Studio access
resource "google_sql_user" "studio_iam_users" {
  for_each = toset(var.cloudsql_iam_users)
  
  name     = each.value
  instance = google_sql_database_instance.main.name
  type     = "CLOUD_IAM_USER"
}

# Output for manual IAM user permission grant
output "iam_users_needing_permissions" {
  value = var.cloudsql_iam_users
  description = "IAM users that need database permissions. Run: make gcp-db-grant-iam-permissions USER=<email> for each user"
}

# Grant Cloud SQL Client role to IAM users
resource "google_project_iam_member" "cloudsql_client" {
  for_each = toset(var.cloudsql_iam_users)
  
  project = var.project_id
  role    = "roles/cloudsql.client"
  member  = "user:${each.value}"
}

# Grant Cloud SQL Instance User role to IAM users for the specific instance
resource "google_project_iam_member" "cloudsql_instance_user" {
  for_each = toset(var.cloudsql_iam_users)
  
  project = var.project_id
  role    = "roles/cloudsql.instanceUser"
  member  = "user:${each.value}"
}

# Grant Cloud SQL Viewer role for read access
resource "google_project_iam_member" "cloudsql_viewer" {
  for_each = toset(var.cloudsql_iam_users)
  
  project = var.project_id
  role    = "roles/cloudsql.viewer"
  member  = "user:${each.value}"
}