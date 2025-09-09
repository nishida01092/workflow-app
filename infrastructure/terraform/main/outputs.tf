# Load Balancer & Network
output "load_balancer_ips" {
  description = "Load Balancer IP addresses"
  value = {
    web = google_compute_global_address.web_lb_ip.address
    api = google_compute_global_address.api_lb_ip.address
  }
}

# Cloud Run Services
output "cloud_run_api_url" {
  description = "The URL of the Cloud Run API service"
  value       = google_cloud_run_v2_service.api.uri
}

output "cloud_run_worker_url" {
  description = "The URL of the Cloud Run Worker service"
  value       = google_cloud_run_v2_service.worker.uri
  sensitive   = true
}

# Database
output "database_connection_name" {
  description = "The connection name of the Cloud SQL instance"
  value       = google_sql_database_instance.main.connection_name
}

# Pub/Sub Resources
output "pubsub_topics" {
  description = "The Pub/Sub topic names"
  value = {
    image_processing = google_pubsub_topic.image_processing.name
    workflow_events  = google_pubsub_topic.workflow_events.name
    dead_letter      = google_pubsub_topic.dead_letter.name
  }
}

output "pubsub_subscriptions" {
  description = "The Pub/Sub subscription names"
  value = {
    image_processing_worker = google_pubsub_subscription.image_processing_worker.name
    workflow_events_api     = google_pubsub_subscription.workflow_events_api.name
  }
}

# Artifact Registry
output "artifact_registry_url" {
  description = "The URL of the Artifact Registry repository"
  value       = "${var.region}-docker.pkg.dev/${var.project_id}/${google_artifact_registry_repository.main.name}"
}

# Storage Buckets
output "storage_buckets" {
  description = "The storage bucket names"
  value = {
    uploads   = google_storage_bucket.buckets["uploads"].name
    processed = google_storage_bucket.buckets["processed"].name
    temp      = google_storage_bucket.buckets["temp"].name
  }
}

# Web App URL (for SSR)
output "web_app_url" {
  description = "The URL of the web application"
  value = var.domain_name != "" ? (
    var.environment == "dev" ? "https://dev.${var.domain_name}" : "https://${var.domain_name}"
  ) : "Domain not configured"
}

# Service Accounts
output "service_accounts" {
  description = "The service account emails"
  value = {
    api    = google_service_account.cloud_run_api.email
    worker = google_service_account.cloud_run_worker.email
    build  = google_service_account.cloud_build.email
  }
}

# Monitoring
output "monitoring_dashboard_url" {
  description = "The URL of the monitoring dashboard"
  value       = var.enable_monitoring ? "https://console.cloud.google.com/monitoring/dashboards/custom/${google_monitoring_dashboard.main[0].id}?project=${var.project_id}" : "Monitoring not enabled"
}

# Cloudflare DNS Records
output "cloudflare_dns_records" {
  description = "Created Cloudflare DNS records"
  value = var.enable_cloudflare_dns ? {
    dev = var.environment == "dev" ? {
      web_hostname = try(cloudflare_record.dev_web[0].hostname, null)
      api_hostname = try(cloudflare_record.dev_api[0].hostname, null)
      web_proxied  = try(cloudflare_record.dev_web[0].proxied, null)
    } : null
    prod = var.environment == "prod" ? {
      web_hostname = try(cloudflare_record.prod_web[0].hostname, null)
      api_hostname = try(cloudflare_record.prod_api[0].hostname, null)
      www_hostname = try(cloudflare_record.prod_www[0].hostname, null)
    } : null
  } : null
}

# Environment Info
output "environment" {
  description = "The deployment environment"
  value       = var.environment
}

output "project_id" {
  description = "The GCP project ID"
  value       = var.project_id
}

output "region" {
  description = "The GCP region"
  value       = var.region
}