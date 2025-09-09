# Data source for current project
data "google_project" "current" {}

# Cloud Storage Buckets using for_each to reduce duplication
resource "google_storage_bucket" "buckets" {
  for_each = toset(["uploads", "processed", "temp"])

  name          = local.bucket_names[each.key]
  location      = var.region
  force_destroy = each.key == "temp" ? true : var.environment != "prod"

  uniform_bucket_level_access = true

  # Apply lifecycle rules from locals
  dynamic "lifecycle_rule" {
    for_each = local.storage_lifecycle_rules[each.key]
    content {
      condition {
        age = lifecycle_rule.value.condition.age
      }
      action {
        type          = lifecycle_rule.value.action.type
        storage_class = lookup(lifecycle_rule.value.action, "storage_class", null)
      }
    }
  }

  # Versioning enabled for all except temp
  versioning {
    enabled = each.key != "temp"
  }

  # CORS only for uploads bucket
  dynamic "cors" {
    for_each = each.key == "uploads" ? [1] : []
    content {
      origin          = var.domain_name != "" ? ["https://${var.domain_name}"] : ["*"]
      method          = ["GET", "HEAD", "PUT", "POST", "DELETE"]
      response_header = ["*"]
      max_age_seconds = 3600
    }
  }

  labels = local.common_labels
}

# Note: Web app bucket removed after migration to SSR.
# Static assets are now served from google_storage_bucket.static_assets in load-balancer.tf