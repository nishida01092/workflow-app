# Cloudflare DNS Configuration
# This file manages DNS records for your domain

# Data source to get the zone using domain name
data "cloudflare_zone" "main" {
  count = var.enable_cloudflare_dns && var.domain_name != "" ? 1 : 0
  name  = var.domain_name
}

# Local variables for IP addresses
locals {
  # Use existing Load Balancer IPs or create new ones
  web_lb_ip = var.environment == "dev" ? google_compute_global_address.web_lb_ip.address : google_compute_global_address.web_lb_ip.address
  api_lb_ip = var.environment == "dev" ? google_compute_global_address.api_lb_ip.address : google_compute_global_address.api_lb_ip.address
}

# A Records for Dev Environment
resource "cloudflare_record" "dev_web" {
  count           = var.environment == "dev" && var.enable_cloudflare_dns && var.domain_name != "" ? 1 : 0
  zone_id         = data.cloudflare_zone.main[0].id
  name            = "dev"
  content         = local.web_lb_ip
  type            = "A"
  ttl             = 1 # Auto
  proxied         = var.enable_cloudflare_proxy
  allow_overwrite = true # Allow overwriting existing records
}

resource "cloudflare_record" "dev_api" {
  count           = var.environment == "dev" && var.enable_cloudflare_dns && var.domain_name != "" ? 1 : 0
  zone_id         = data.cloudflare_zone.main[0].id
  name            = "api-dev"
  content         = local.api_lb_ip
  type            = "A"
  ttl             = 1 # Auto
  proxied         = var.enable_cloudflare_proxy
  allow_overwrite = true # Allow overwriting existing records
}

# A Records for Prod Environment
resource "cloudflare_record" "prod_web" {
  count           = var.environment == "prod" && var.enable_cloudflare_dns && var.domain_name != "" ? 1 : 0
  zone_id         = data.cloudflare_zone.main[0].id
  name            = "@"
  content         = local.web_lb_ip
  type            = "A"
  ttl             = 1 # Auto
  proxied         = var.enable_cloudflare_proxy
  allow_overwrite = true
}

resource "cloudflare_record" "prod_api" {
  count           = var.environment == "prod" && var.enable_cloudflare_dns && var.domain_name != "" ? 1 : 0
  zone_id         = data.cloudflare_zone.main[0].id
  name            = "api"
  content         = local.api_lb_ip
  type            = "A"
  ttl             = 1 # Auto
  proxied         = var.enable_cloudflare_proxy
  allow_overwrite = true
}

resource "cloudflare_record" "prod_www" {
  count           = var.environment == "prod" && var.enable_cloudflare_dns && var.domain_name != "" ? 1 : 0
  zone_id         = data.cloudflare_zone.main[0].id
  name            = "www"
  content         = "workflow-app.app"
  type            = "CNAME"
  ttl             = 1 # Auto
  proxied         = var.enable_cloudflare_proxy
  allow_overwrite = true
}

# SSL/TLS settings for the zone (commented out - requires additional permissions)
# resource "cloudflare_zone_settings_override" "workflow-app" {
#   count   = var.cloudflare_zone_id != "" ? 1 : 0
#   zone_id = data.cloudflare_zone.workflow-app[0].id
#
#   settings {
#     ssl                      = var.enable_cloudflare_proxy ? "flexible" : "off"  # Off when using Google SSL
#     always_use_https         = "on"
#     automatic_https_rewrites = "on"
#     min_tls_version         = "1.2"
#   }
# }

# Page Rules for HTTPS enforcement (only when using Cloudflare proxy)
# resource "cloudflare_page_rule" "force_https" {
#   count    = var.enable_cloudflare_proxy && var.cloudflare_zone_id != "" ? 1 : 0
#   zone_id  = data.cloudflare_zone.workflow-app[0].id
#   target   = var.environment == "dev" ? "*.dev.workflow-app.app/*" : "*.workflow-app.app/*"
#   priority = 1
#
#   actions {
#     always_use_https = true
#   }
# }