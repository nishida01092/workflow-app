# GCP Load Balancer with Cloudflare DNS Configuration
# This setup uses Cloudflare for DNS and GCP for Load Balancing

# Global IP addresses for Load Balancers
resource "google_compute_global_address" "web_lb_ip" {
  name        = "${var.app_name}-web-lb-ip-${var.environment}"
  description = "Global IP for web application load balancer"
}

resource "google_compute_global_address" "api_lb_ip" {
  name        = "${var.app_name}-api-lb-ip-${var.environment}"
  description = "Global IP for API load balancer"
}

# Cloud Storage bucket for static assets
resource "google_storage_bucket" "static_assets" {
  name          = "${var.project_id}-static-assets-${var.environment}"
  location      = var.region
  force_destroy = var.environment == "dev" ? true : false

  uniform_bucket_level_access = true

  cors {
    origin          = var.environment == "dev" ? ["https://dev.workflow-app.app", "http://localhost:*"] : ["https://workflow-app.app", "https://www.workflow-app.app", "http://localhost:*"]
    method          = ["GET", "HEAD", "OPTIONS"]
    response_header = ["Content-Type", "Cache-Control", "Access-Control-Allow-Origin"]
    max_age_seconds = 3600
  }

  lifecycle_rule {
    condition {
      age = var.environment == "dev" ? 30 : 365
    }
    action {
      type = "Delete"
    }
  }

  website {
    main_page_suffix = "index.html"
    not_found_page   = "404.html"
  }
}

# Make bucket publicly readable
resource "google_storage_bucket_iam_member" "static_assets_public" {
  bucket = google_storage_bucket.static_assets.name
  role   = "roles/storage.objectViewer"
  member = "allUsers"
}

# Backend bucket for load balancer (serves static assets)
resource "google_compute_backend_bucket" "static_assets_backend" {
  name        = "${var.app_name}-static-backend-${var.environment}"
  bucket_name = google_storage_bucket.static_assets.name
  enable_cdn  = true

  cdn_policy {
    cache_mode        = "CACHE_ALL_STATIC"
    default_ttl       = 3600
    max_ttl           = 86400
    client_ttl        = 3600
    serve_while_stale = 86400
  }
}

# Network Endpoint Groups for Cloud Run services
resource "google_compute_region_network_endpoint_group" "web_ssr_neg" {
  name                  = "${var.app_name}-web-ssr-neg-${var.environment}"
  network_endpoint_type = "SERVERLESS"
  region                = var.region

  cloud_run {
    service = google_cloud_run_v2_service.web.name
  }
}

resource "google_compute_region_network_endpoint_group" "api_neg" {
  name                  = "${var.app_name}-api-neg-${var.environment}"
  network_endpoint_type = "SERVERLESS"
  region                = var.region

  cloud_run {
    service = google_cloud_run_v2_service.api.name
  }
}

# Backend services
resource "google_compute_backend_service" "web_ssr_backend" {
  name     = "${var.app_name}-web-ssr-backend-${var.environment}"
  protocol = "HTTP"
  # timeout_sec is not supported for serverless NEGs

  backend {
    group = google_compute_region_network_endpoint_group.web_ssr_neg.id
  }

  log_config {
    enable = true
  }
}

resource "google_compute_backend_service" "api_backend" {
  name     = "${var.app_name}-api-backend-${var.environment}"
  protocol = "HTTP"
  # timeout_sec is not supported for serverless NEGs

  backend {
    group = google_compute_region_network_endpoint_group.api_neg.id
  }

  log_config {
    enable = true
  }
}

# URL maps for routing
resource "google_compute_url_map" "web_lb" {
  name            = "${var.app_name}-web-lb-${var.environment}"
  default_service = google_compute_backend_service.web_ssr_backend.id

  host_rule {
    hosts        = var.environment == "dev" ? ["dev.workflow-app.app"] : ["workflow-app.app", "www.workflow-app.app"]
    path_matcher = "web-paths"
  }

  path_matcher {
    name            = "web-paths"
    default_service = google_compute_backend_service.web_ssr_backend.id

    path_rule {
      paths   = ["/assets/*", "/static/*", "/_next/static/*"]
      service = google_compute_backend_bucket.static_assets_backend.id
    }
  }
}

resource "google_compute_url_map" "api_lb" {
  name            = "${var.app_name}-api-lb-${var.environment}"
  default_service = google_compute_backend_service.api_backend.id
}

# SSL Certificates
resource "google_compute_managed_ssl_certificate" "web" {
  name = "${var.app_name}-web-ssl-cert-${var.environment}"

  managed {
    domains = var.environment == "dev" ? ["dev.workflow-app.app"] : ["workflow-app.app", "www.workflow-app.app"]
  }
}

resource "google_compute_managed_ssl_certificate" "api" {
  name = "${var.app_name}-api-ssl-cert-${var.environment}"

  managed {
    domains = var.environment == "dev" ? ["api-dev.workflow-app.app"] : ["api.workflow-app.app"]
  }
}

# HTTP proxies (for redirect to HTTPS)
resource "google_compute_target_http_proxy" "web_lb_http" {
  name    = "${var.app_name}-web-lb-http-proxy-${var.environment}"
  url_map = google_compute_url_map.web_lb.id
}

resource "google_compute_target_http_proxy" "api_lb_http" {
  name    = "${var.app_name}-api-lb-http-proxy-${var.environment}"
  url_map = google_compute_url_map.api_lb.id
}

# HTTPS proxies
resource "google_compute_target_https_proxy" "web_lb_https" {
  name             = "${var.app_name}-web-lb-https-proxy-${var.environment}"
  url_map          = google_compute_url_map.web_lb.id
  ssl_certificates = [google_compute_managed_ssl_certificate.web.id]
}

resource "google_compute_target_https_proxy" "api_lb_https" {
  name             = "${var.app_name}-api-lb-https-proxy-${var.environment}"
  url_map          = google_compute_url_map.api_lb.id
  ssl_certificates = [google_compute_managed_ssl_certificate.api.id]
}

# HTTP Forwarding rules (port 80)
resource "google_compute_global_forwarding_rule" "web_lb_http" {
  name       = "${var.app_name}-web-lb-http-${var.environment}"
  target     = google_compute_target_http_proxy.web_lb_http.id
  port_range = "80"
  ip_address = google_compute_global_address.web_lb_ip.address
}

resource "google_compute_global_forwarding_rule" "api_lb_http" {
  name       = "${var.app_name}-api-lb-http-${var.environment}"
  target     = google_compute_target_http_proxy.api_lb_http.id
  port_range = "80"
  ip_address = google_compute_global_address.api_lb_ip.address
}

# HTTPS Forwarding rules (port 443)
resource "google_compute_global_forwarding_rule" "web_lb_https" {
  name       = "${var.app_name}-web-lb-https-${var.environment}"
  target     = google_compute_target_https_proxy.web_lb_https.id
  port_range = "443"
  ip_address = google_compute_global_address.web_lb_ip.address
}

resource "google_compute_global_forwarding_rule" "api_lb_https" {
  name       = "${var.app_name}-api-lb-https-${var.environment}"
  target     = google_compute_target_https_proxy.api_lb_https.id
  port_range = "443"
  ip_address = google_compute_global_address.api_lb_ip.address
}

# Outputs for Cloudflare configuration
output "web_lb_ip" {
  value       = google_compute_global_address.web_lb_ip.address
  description = "IP address for web application - use this for workflow-app.app A record in Cloudflare"
}

output "api_lb_ip" {
  value       = google_compute_global_address.api_lb_ip.address
  description = "IP address for API - use this for api.workflow-app.app A record in Cloudflare"
}

output "static_assets_bucket" {
  value       = google_storage_bucket.static_assets.url
  description = "GCS bucket URL for static assets"
}

output "cloudflare_dns_configuration" {
  value       = <<EOF

=== Cloudflare DNS Configuration for ${var.environment == "dev" ? "DEV" : "PROD"} Environment ===

Add these records in Cloudflare DNS management:

${var.environment == "dev" ? "1. A Record for dev.workflow-app.app:" : "1. A Record for workflow-app.app:"}
   - Type: A
   - Name: ${var.environment == "dev" ? "dev" : "@"}
   - IPv4 address: ${google_compute_global_address.web_lb_ip.address}
   - Proxy status: Proxied (orange cloud)
   - TTL: Auto

${var.environment == "dev" ? "2. A Record for api-dev.workflow-app.app:" : "2. A Record for api.workflow-app.app:"}
   - Type: A
   - Name: ${var.environment == "dev" ? "api-dev" : "api"}
   - IPv4 address: ${google_compute_global_address.api_lb_ip.address}
   - Proxy status: Proxied (orange cloud)
   - TTL: Auto

${var.environment == "dev" ? "3. CNAME Record for assets-dev.workflow-app.app:" : "3. CNAME Record for www.workflow-app.app:"}
   - Type: CNAME
   - Name: ${var.environment == "dev" ? "assets-dev" : "www"}
   - Target: ${var.environment == "dev" ? "storage.googleapis.com" : "workflow-app.app"}
   - Proxy status: ${var.environment == "dev" ? "DNS only (grey cloud)" : "Proxied (orange cloud)"}
   - TTL: Auto

${var.environment == "prod" ? "4. CNAME Record for assets.workflow-app.app:\n   - Type: CNAME\n   - Name: assets\n   - Target: storage.googleapis.com\n   - Proxy status: DNS only (grey cloud)\n   - TTL: Auto" : ""}

=== Cloudflare SSL/TLS Settings ===

1. Go to SSL/TLS → Overview
2. Set encryption mode to: Full
3. Enable "Always Use HTTPS"
4. Enable "Automatic HTTPS Rewrites"

EOF
  description = "Instructions for configuring Cloudflare DNS"
}