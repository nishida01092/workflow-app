# Unified Secret Manager resources using for_each
resource "google_secret_manager_secret" "all" {
  for_each = local.secret_ids

  secret_id = each.value

  replication {
    auto {}
  }

  labels = local.common_labels
}

# Note: Cloudflare API token is managed via environment variable CLOUDFLARE_API_TOKEN
# This keeps the setup simple for public repositories

# Database password secret version
resource "google_secret_manager_secret_version" "db_password" {
  secret      = google_secret_manager_secret.all["db_password"].id
  secret_data = random_password.db_password.result
}

# Database connection string secret version (for Cloud SQL Connector)
resource "google_secret_manager_secret_version" "db_connection_string" {
  secret = google_secret_manager_secret.all["db_connection_string"].id
  secret_data = format(
    "postgresql://%s:%s@localhost/%s?host=/cloudsql/%s",
    google_sql_user.app.name,
    random_password.db_password.result,
    google_sql_database.main.name,
    google_sql_database_instance.main.connection_name
  )
}

# Storage bucket name secrets
resource "google_secret_manager_secret_version" "gcs_buckets" {
  for_each = {
    gcs_bucket_uploads   = google_storage_bucket.buckets["uploads"].name
    gcs_bucket_processed = google_storage_bucket.buckets["processed"].name
    gcs_bucket_temp      = google_storage_bucket.buckets["temp"].name
  }

  secret      = google_secret_manager_secret.all[each.key].id
  secret_data = each.value
}

# Pub/Sub topic secrets
resource "google_secret_manager_secret_version" "pubsub_topics" {
  for_each = {
    pubsub_image_processing_topic = google_pubsub_topic.image_processing.name
    pubsub_workflow_events_topic  = google_pubsub_topic.workflow_events.name
  }

  secret      = google_secret_manager_secret.all[each.key].id
  secret_data = each.value
}

# Pub/Sub subscription secrets
resource "google_secret_manager_secret_version" "pubsub_subscriptions" {
  for_each = {
    pubsub_image_processing_subscription = google_pubsub_subscription.image_processing_worker.name
  }

  secret      = google_secret_manager_secret.all[each.key].id
  secret_data = each.value
}

# Note: API key management is handled by GCP API Keys service
# Webhook secrets can be managed through Secret Manager if needed for external webhooks