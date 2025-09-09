# Cloud Run API Service
resource "google_cloud_run_v2_service" "api" {
  name                = "${local.resource_prefix}-api"
  location            = var.region
  deletion_protection = false

  template {
    service_account = google_service_account.cloud_run_api.email
    
    # Cloud SQL接続を有効にする
    volumes {
      name = "cloudsql"
      cloud_sql_instance {
        instances = [google_sql_database_instance.main.connection_name]
      }
    }

    containers {
      # API Docker image from Artifact Registry
      image = "${google_artifact_registry_repository.main.location}-docker.pkg.dev/${var.project_id}/${google_artifact_registry_repository.main.repository_id}/api:latest"

      # Mount Cloud SQL socket
      volume_mounts {
        name       = "cloudsql"
        mount_path = "/cloudsql"
      }

      resources {
        limits = {
          cpu    = var.cloud_run_api_config.cpu
          memory = var.cloud_run_api_config.memory
        }
        cpu_idle = true
      }

      ports {
        container_port = 3100 # API server port
      }

      # Plain environment variables
      env {
        name  = "NODE_ENV"
        value = "production"
      }

      env {
        name  = "ENVIRONMENT"
        value = var.environment
      }

      env {
        name  = "GCP_PROJECT_ID"
        value = var.project_id
      }

      env {
        name  = "USE_PUBSUB"
        value = "true"
      }

      env {
        name  = "API_PORT"
        value = "3100"
      }

      env {
        name  = "API_HOST"
        value = "0.0.0.0"
      }

      env {
        name  = "LOG_LEVEL"
        value = var.environment == "production" ? "info" : "debug"
      }

      env {
        name  = "LOG_FORMAT"
        value = "json"
      }

      env {
        name  = "CORS_ORIGINS"
        value = var.cors_origins
      }

      env {
        name  = "RATE_LIMIT_WINDOW_MS"
        value = "60000"
      }

      env {
        name  = "RATE_LIMIT_MAX_REQUESTS"
        value = "100"
      }

      env {
        name  = "MAX_IMAGE_SIZE_MB"
        value = "50"
      }

      env {
        name  = "IMAGE_PROCESSING_TIMEOUT_MS"
        value = "300000"
      }

      env {
        name  = "JOB_CONCURRENCY"
        value = "5"
      }

      env {
        name  = "JOB_MAX_ATTEMPTS"
        value = "3"
      }

      # Secret environment variables
      env {
        name = "DATABASE_URL"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.all["db_connection_string"].secret_id
            version = "latest"
          }
        }
      }

      env {
        name = "PUBSUB_IMAGE_PROCESSING_TOPIC"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.all["pubsub_image_processing_topic"].secret_id
            version = "latest"
          }
        }
      }

      env {
        name = "PUBSUB_WORKFLOW_EVENTS_TOPIC"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.all["pubsub_workflow_events_topic"].secret_id
            version = "latest"
          }
        }
      }

      env {
        name = "GCS_BUCKET_UPLOADS"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.all["gcs_bucket_uploads"].secret_id
            version = "latest"
          }
        }
      }

      env {
        name = "GCS_BUCKET_PROCESSED"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.all["gcs_bucket_processed"].secret_id
            version = "latest"
          }
        }
      }

      env {
        name = "GCS_BUCKET_TEMP"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.all["gcs_bucket_temp"].secret_id
            version = "latest"
          }
        }
      }

      # Health checks for API
      liveness_probe {
        http_get {
          path = "/api/v1/health"
          port = 3100
        }
        initial_delay_seconds = 60
        period_seconds        = 30
        timeout_seconds       = 10
        failure_threshold     = 3
      }
      
      startup_probe {
        http_get {
          path = "/api/v1/startup"
          port = 3100
        }
        initial_delay_seconds = 5
        period_seconds        = 10
        timeout_seconds       = 5
        failure_threshold     = 20
      }
    }

    scaling {
      min_instance_count = var.cloud_run_api_config.min_instances
      max_instance_count = var.cloud_run_api_config.max_instances
    }

    timeout                          = "${var.cloud_run_api_config.timeout_seconds}s"
    max_instance_request_concurrency = var.cloud_run_api_config.max_concurrency
  }

  traffic {
    type    = "TRAFFIC_TARGET_ALLOCATION_TYPE_LATEST"
    percent = 100
  }

  depends_on = [
    google_sql_database_instance.main,
    google_pubsub_topic.image_processing,
    google_pubsub_topic.workflow_events,
  ]
}

# Cloud Run Worker Service
resource "google_cloud_run_v2_service" "worker" {
  name                = "${local.resource_prefix}-worker"
  location            = var.region
  deletion_protection = false

  template {
    service_account       = google_service_account.cloud_run_worker.email
    execution_environment = "EXECUTION_ENVIRONMENT_GEN2"

    containers {
      # Worker Docker image from Artifact Registry
      image = "${google_artifact_registry_repository.main.location}-docker.pkg.dev/${var.project_id}/${google_artifact_registry_repository.main.repository_id}/worker:latest"

      resources {
        limits = {
          cpu    = var.cloud_run_worker_config.cpu
          memory = var.cloud_run_worker_config.memory
        }
        cpu_idle = false # Always allocated for workers
      }

      ports {
        container_port = 3200 # Worker server port
      }


      # Plain environment variables
      env {
        name  = "NODE_ENV"
        value = "production"
      }

      env {
        name  = "ENVIRONMENT"
        value = var.environment
      }

      env {
        name  = "GCP_PROJECT_ID"
        value = var.project_id
      }

      env {
        name  = "USE_PUBSUB"
        value = "true"
      }

      env {
        name  = "LOG_LEVEL"
        value = var.environment == "production" ? "info" : "debug"
      }

      env {
        name  = "LOG_FORMAT"
        value = "json"
      }

      env {
        name  = "JOB_CONCURRENCY"
        value = "10"
      }

      env {
        name  = "JOB_MAX_ATTEMPTS"
        value = "3"
      }

      env {
        name  = "IMAGE_PROCESSING_TIMEOUT_MS"
        value = "300000"
      }

      env {
        name  = "MAX_IMAGE_SIZE_MB"
        value = "50"
      }

      # Secret environment variables
      env {
        name = "DATABASE_URL"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.all["db_connection_string"].secret_id
            version = "latest"
          }
        }
      }

      env {
        name = "PUBSUB_IMAGE_PROCESSING_SUBSCRIPTION"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.all["pubsub_image_processing_subscription"].secret_id
            version = "latest"
          }
        }
      }

      env {
        name = "PUBSUB_WORKFLOW_EVENTS_TOPIC"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.all["pubsub_workflow_events_topic"].secret_id
            version = "latest"
          }
        }
      }

      env {
        name = "GCS_BUCKET_UPLOADS"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.all["gcs_bucket_uploads"].secret_id
            version = "latest"
          }
        }
      }

      env {
        name = "GCS_BUCKET_PROCESSED"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.all["gcs_bucket_processed"].secret_id
            version = "latest"
          }
        }
      }

      env {
        name = "GCS_BUCKET_TEMP"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.all["gcs_bucket_temp"].secret_id
            version = "latest"
          }
        }
      }

      # Health checks for Worker
      liveness_probe {
        http_get {
          path = "/health"
          port = 3200
        }
        initial_delay_seconds = 30
        period_seconds        = 30
        timeout_seconds       = 10
        failure_threshold     = 3
      }
      
      startup_probe {
        http_get {
          path = "/startup"
          port = 3200
        }
        initial_delay_seconds = 5
        period_seconds        = 10
        timeout_seconds       = 5
        failure_threshold     = 20
      }
    }

    scaling {
      min_instance_count = var.cloud_run_worker_config.min_instances
      max_instance_count = var.cloud_run_worker_config.max_instances
    }

    timeout                          = "${var.cloud_run_worker_config.timeout_seconds}s"
    max_instance_request_concurrency = var.cloud_run_worker_config.max_concurrency
  }

  traffic {
    type    = "TRAFFIC_TARGET_ALLOCATION_TYPE_LATEST"
    percent = 100
  }

  depends_on = [
    google_sql_database_instance.main,
    google_pubsub_subscription.image_processing_worker,
  ]
}

# Cloud Run Web SSR Service
resource "google_cloud_run_v2_service" "web" {
  name                = "${local.resource_prefix}-web"
  location            = var.region
  deletion_protection = false

  template {
    service_account = google_service_account.cloud_run_api.email # Use API service account for simplicity

    containers {
      # Web SSR Docker image from Artifact Registry
      image = "${google_artifact_registry_repository.main.location}-docker.pkg.dev/${var.project_id}/${google_artifact_registry_repository.main.repository_id}/web:latest"

      resources {
        limits = {
          cpu    = "1"
          memory = "512Mi"
        }
        cpu_idle = true
      }

      ports {
        container_port = 3000 # Web server port
      }

      # Plain environment variables
      env {
        name  = "NODE_ENV"
        value = "production"
      }

      env {
        name  = "API_URL"
        value = "https://${local.resource_prefix}-api-${var.region}.a.run.app"
      }

      env {
        name  = "PUBLIC_URL"
        value = "https://${local.resource_prefix}-web-${var.region}.a.run.app"
      }
    }

    scaling {
      min_instance_count = 0
      max_instance_count = 10
    }

    timeout                          = "60s"
    max_instance_request_concurrency = 100
  }

  traffic {
    type    = "TRAFFIC_TARGET_ALLOCATION_TYPE_LATEST"
    percent = 100
  }
}

# Allow unauthenticated access to API (will be protected by application-level auth)
resource "google_cloud_run_service_iam_member" "api_public" {
  location = google_cloud_run_v2_service.api.location
  service  = google_cloud_run_v2_service.api.name
  role     = "roles/run.invoker"
  member   = "allUsers"
}

# Allow unauthenticated access to Web
resource "google_cloud_run_service_iam_member" "web_public" {
  location = google_cloud_run_v2_service.web.location
  service  = google_cloud_run_v2_service.web.name
  role     = "roles/run.invoker"
  member   = "allUsers"
}

# Worker should only be invokable by the API service
resource "google_cloud_run_service_iam_member" "worker_invoker" {
  location = google_cloud_run_v2_service.worker.location
  service  = google_cloud_run_v2_service.worker.name
  role     = "roles/run.invoker"
  member   = "serviceAccount:${google_service_account.cloud_run_api.email}"
}