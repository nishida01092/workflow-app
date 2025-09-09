locals {
  # Common resource naming
  resource_prefix = "${var.app_name}-${var.environment}"

  # Common labels for all resources
  common_labels = {
    app         = var.app_name
    environment = var.environment
    managed_by  = "terraform"
  }

  # Service account names
  service_accounts = {
    api    = "${local.resource_prefix}-api"
    worker = "${local.resource_prefix}-worker"
    build  = "${local.resource_prefix}-build"
  }

  # Bucket names (with project number appended for uniqueness)
  bucket_names = {
    uploads   = "${local.resource_prefix}-uploads-${data.google_project.current.number}"
    processed = "${local.resource_prefix}-processed-${data.google_project.current.number}"
    temp      = "${local.resource_prefix}-temp-${data.google_project.current.number}"
  }

  # Secret IDs
  secret_ids = {
    db_password                          = "${local.resource_prefix}-db-password"
    db_connection_string                 = "${local.resource_prefix}-db-connection-string"
    gcs_bucket_uploads                   = "${local.resource_prefix}-gcs-bucket-uploads"
    gcs_bucket_processed                 = "${local.resource_prefix}-gcs-bucket-processed"
    gcs_bucket_temp                      = "${local.resource_prefix}-gcs-bucket-temp"
    pubsub_image_processing_topic        = "${local.resource_prefix}-pubsub-image-processing-topic"
    pubsub_image_processing_subscription = "${local.resource_prefix}-pubsub-image-processing-subscription"
    pubsub_workflow_events_topic         = "${local.resource_prefix}-pubsub-workflow-events-topic"
  }

  # IAM roles mapping for service accounts
  iam_roles = {
    common = [
      "roles/cloudsql.client",
      "roles/storage.objectAdmin",
      "roles/secretmanager.secretAccessor",
      "roles/logging.logWriter",
      "roles/monitoring.metricWriter",
    ]
    api = [
      "roles/pubsub.publisher",
    ]
    worker = [
      "roles/pubsub.subscriber",
      "roles/pubsub.publisher",
    ]
    build = [
      "roles/cloudbuild.builds.builder",
      "roles/run.admin",
      "roles/iam.serviceAccountUser",
      "roles/artifactregistry.writer",
      "roles/secretmanager.secretAccessor",
    ]
  }

  # Storage lifecycle rules
  storage_lifecycle_rules = {
    uploads = [
      {
        condition = {
          age = 30
        }
        action = {
          type = "Delete"
        }
      },
      {
        condition = {
          age = 7
        }
        action = {
          type          = "SetStorageClass"
          storage_class = "NEARLINE"
        }
      }
    ]
    processed = [
      {
        condition = {
          age = 90
        }
        action = {
          type = "Delete"
        }
      },
      {
        condition = {
          age = 30
        }
        action = {
          type          = "SetStorageClass"
          storage_class = "NEARLINE"
        }
      }
    ]
    temp = [
      {
        condition = {
          age = 1
        }
        action = {
          type = "Delete"
        }
      }
    ]
  }
}