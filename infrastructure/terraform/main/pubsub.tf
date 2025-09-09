# Cloud Pub/Sub Topics
resource "google_pubsub_topic" "image_processing" {
  name = "${local.resource_prefix}-image-processing"

  message_retention_duration = "86400s" # 1 day

  schema_settings {
    schema   = google_pubsub_schema.image_processing.id
    encoding = "JSON"
  }

  labels = merge(local.common_labels, {
    purpose = "image-processing-queue"
  })
}

resource "google_pubsub_topic" "workflow_events" {
  name = "${local.resource_prefix}-workflow-events"

  message_retention_duration = "86400s" # 1 day

  labels = merge(local.common_labels, {
    purpose = "workflow-event-stream"
  })
}

# Dead Letter Topic
resource "google_pubsub_topic" "dead_letter" {
  name = "${local.resource_prefix}-dead-letter"

  message_retention_duration = "604800s" # 7 days

  labels = merge(local.common_labels, {
    purpose = "dead-letter-queue"
  })
}

# Message schema for type safety
resource "google_pubsub_schema" "image_processing" {
  name = "${local.resource_prefix}-image-processing-schema"
  type = "AVRO"
  definition = jsonencode({
    type = "record"
    name = "ImageProcessingJob"
    fields = [
      {
        name = "jobId"
        type = "string"
      },
      {
        name = "workflowId"
        type = "string"
      },
      {
        name = "userId"
        type = "string"
      },
      {
        name = "inputUrl"
        type = "string"
      },
      {
        name = "operations"
        type = {
          type = "array"
          items = {
            type = "record"
            name = "Operation"
            fields = [
              {
                name = "type"
                type = "string"
              },
              {
                name    = "parameters"
                type    = ["null", "string"]
                default = null
              }
            ]
          }
        }
      },
      {
        name    = "priority"
        type    = ["null", "int"]
        default = 0
      },
      {
        name = "createdAt"
        type = "string"
      }
    ]
  })
}

# Dead letter monitoring subscription
resource "google_pubsub_subscription" "dead_letter_monitor" {
  name  = "${local.resource_prefix}-dead-letter-monitor"
  topic = google_pubsub_topic.dead_letter.name

  message_retention_duration = "604800s" # 7 days
  retain_acked_messages      = true      # Keep for investigation

  labels = merge(local.common_labels, {
    purpose = "monitoring-dead-letters"
  })
}

# Cloud Pub/Sub Subscriptions
resource "google_pubsub_subscription" "image_processing_worker" {
  name  = "${local.resource_prefix}-image-processing-worker"
  topic = google_pubsub_topic.image_processing.id

  # Pull subscription for worker service
  ack_deadline_seconds = 600 # 10 minutes for long-running tasks

  retry_policy {
    minimum_backoff = "10s"
    maximum_backoff = "600s"
  }

  dead_letter_policy {
    dead_letter_topic     = google_pubsub_topic.dead_letter.id
    max_delivery_attempts = 5
  }

  # Enable exactly once delivery
  enable_exactly_once_delivery = true

  # Message retention
  message_retention_duration = "86400s" # 1 day
  retain_acked_messages      = false

  # Expiration
  expiration_policy {
    ttl = "" # Never expire
  }

  labels = merge(local.common_labels, {
    consumer = "worker-service"
  })
}

resource "google_pubsub_subscription" "workflow_events_api" {
  name  = "${local.resource_prefix}-workflow-events-api"
  topic = google_pubsub_topic.workflow_events.id

  # Push subscription to Cloud Run API
  push_config {
    push_endpoint = "${google_cloud_run_v2_service.api.uri}/internal/pubsub/workflow-events"

    oidc_token {
      service_account_email = google_service_account.pubsub_invoker.email
    }

    attributes = {
      x-goog-version = "v1"
    }
  }

  ack_deadline_seconds = 60

  retry_policy {
    minimum_backoff = "5s"
    maximum_backoff = "60s"
  }

  labels = merge(local.common_labels, {
    consumer = "api-service"
  })
}

# Service Account for Pub/Sub to invoke Cloud Run
resource "google_service_account" "pubsub_invoker" {
  account_id   = "${local.resource_prefix}-pubsub-invoker"
  display_name = "${var.app_name} Pub/Sub Invoker (${var.environment})"
  description  = "Service account for Pub/Sub to invoke Cloud Run services"
}

# Grant Pub/Sub the ability to invoke Cloud Run
resource "google_cloud_run_service_iam_member" "pubsub_invoker_api" {
  location = google_cloud_run_v2_service.api.location
  service  = google_cloud_run_v2_service.api.name
  role     = "roles/run.invoker"
  member   = "serviceAccount:${google_service_account.pubsub_invoker.email}"
}

# Grant service accounts permissions to publish/subscribe
resource "google_pubsub_topic_iam_member" "api_publisher_image_processing" {
  topic  = google_pubsub_topic.image_processing.name
  role   = "roles/pubsub.publisher"
  member = "serviceAccount:${google_service_account.cloud_run_api.email}"
}

resource "google_pubsub_topic_iam_member" "api_publisher_workflow_events" {
  topic  = google_pubsub_topic.workflow_events.name
  role   = "roles/pubsub.publisher"
  member = "serviceAccount:${google_service_account.cloud_run_api.email}"
}

resource "google_pubsub_subscription_iam_member" "worker_subscriber" {
  subscription = google_pubsub_subscription.image_processing_worker.name
  role         = "roles/pubsub.subscriber"
  member       = "serviceAccount:${google_service_account.cloud_run_worker.email}"
}

resource "google_pubsub_topic_iam_member" "worker_publisher_workflow_events" {
  topic  = google_pubsub_topic.workflow_events.name
  role   = "roles/pubsub.publisher"
  member = "serviceAccount:${google_service_account.cloud_run_worker.email}"
}

