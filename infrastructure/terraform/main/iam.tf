# Service Accounts
resource "google_service_account" "cloud_run_api" {
  account_id   = local.service_accounts.api
  display_name = "${var.app_name} API Service Account (${var.environment})"
  description  = "Service account for Cloud Run API service"
}

resource "google_service_account" "cloud_run_worker" {
  account_id   = local.service_accounts.worker
  display_name = "${var.app_name} Worker Service Account (${var.environment})"
  description  = "Service account for Cloud Run Worker service"
}

resource "google_service_account" "cloud_build" {
  account_id   = local.service_accounts.build
  display_name = "${var.app_name} Cloud Build Service Account (${var.environment})"
  description  = "Service account for Cloud Build CI/CD"
}

# IAM Bindings using for_each to reduce duplication
# Common roles for both API and Worker
resource "google_project_iam_member" "service_account_common_roles" {
  for_each = {
    for pair in setproduct(
      ["api", "worker"],
      local.iam_roles.common
      ) : "${pair[0]}-${pair[1]}" => {
      service_account = pair[0]
      role            = pair[1]
    }
  }

  project = var.project_id
  role    = each.value.role
  member  = "serviceAccount:${each.value.service_account == "api" ? google_service_account.cloud_run_api.email : google_service_account.cloud_run_worker.email}"
}

# API-specific roles
resource "google_project_iam_member" "api_specific_roles" {
  for_each = toset(local.iam_roles.api)

  project = var.project_id
  role    = each.value
  member  = "serviceAccount:${google_service_account.cloud_run_api.email}"
}

# Worker-specific roles
resource "google_project_iam_member" "worker_specific_roles" {
  for_each = toset(local.iam_roles.worker)

  project = var.project_id
  role    = each.value
  member  = "serviceAccount:${google_service_account.cloud_run_worker.email}"
}

# Cloud Build roles
resource "google_project_iam_member" "cloud_build_roles" {
  for_each = toset(local.iam_roles.build)

  project = var.project_id
  role    = each.value
  member  = "serviceAccount:${google_service_account.cloud_build.email}"
}

# Allow Cloud Build to act as Cloud Run service accounts
resource "google_service_account_iam_member" "cloud_build_act_as_api" {
  service_account_id = google_service_account.cloud_run_api.name
  role               = "roles/iam.serviceAccountUser"
  member             = "serviceAccount:${google_service_account.cloud_build.email}"
}

resource "google_service_account_iam_member" "cloud_build_act_as_worker" {
  service_account_id = google_service_account.cloud_run_worker.name
  role               = "roles/iam.serviceAccountUser"
  member             = "serviceAccount:${google_service_account.cloud_build.email}"
}