# workflow-app Makefile - Cloud Native
.PHONY: help install clean build test lint format typecheck \
	local-dev local-dev-stop local-dev-status \
	gcp-auth gcp-setup gcp-init \
	tf-init tf-plan tf-apply tf-destroy tf-output \
	gcp-docker-auth gcp-docker-build gcp-docker-push \
	gcp-deploy-api gcp-deploy-worker gcp-deploy-web gcp-deploy \
	gcp-db-migrate gcp-db-apply \
	gcp-logs-api gcp-logs-worker gcp-logs-errors \
	gcp-health gcp-infrastructure gcp-full-deploy gcp-quick-deploy gcp-update-secrets gcp-clean \
	gcp-dns-setup gcp-dns-apply gcp-dns-check gcp-ssl-status \
	gcp-api-traffic-update gcp-api-revisions gcp-diagnostics gcp-terraform-refresh \
	gcp-help

# Default target
.DEFAULT_GOAL := help

# Variables
PNPM := pnpm

# Colors for output
CYAN := \033[0;36m
GREEN := \033[0;32m
RED := \033[0;31m
YELLOW := \033[0;33m
NC := \033[0m # No Color

# GCP Variables (Default: dev environment)
GCP_PROJECT_ID ?= your-project-xxxxx
GCP_REGION ?= us-central1
GCP_ZONE ?= us-central1-a
ENV ?= dev
ENVIRONMENT ?= $(ENV)
TERRAFORM_DIR := infrastructure/terraform/main

# ==================== Help ====================
help: ## Show this help message
	@echo '${CYAN}workflow-app Makefile${NC}'
	@echo ''
	@echo 'Usage:'
	@echo '  ${GREEN}make${NC} ${YELLOW}<target>${NC}'
	@echo ''
	@echo '${YELLOW}Local Development:${NC}'
	@echo '  ${GREEN}make local-dev${NC}       - Start web UI connected to dev API'
	@echo '  ${GREEN}make local-dev-stop${NC}  - Stop local services'
	@echo '  ${GREEN}make local-dev-status${NC} - Check service status'
	@echo ''
	@echo '${YELLOW}All Available Targets:${NC}'
	@awk 'BEGIN {FS = ":.*?## "} /^[a-zA-Z_-]+:.*?## / {printf "  ${GREEN}%-20s${NC} %s\n", $$1, $$2}' $(MAKEFILE_LIST)

# ==================== Local Development ====================
install: ## Install dependencies
	@echo "${CYAN}📦 Installing dependencies...${NC}"
	$(PNPM) install

clean: ## Clean build artifacts and node_modules
	@echo "${CYAN}🧹 Cleaning build artifacts...${NC}"
	$(PNPM) clean || true
	rm -rf node_modules apps/*/node_modules packages/*/node_modules packages/nodes/*/node_modules
	@echo "${GREEN}✅ Cleanup complete!${NC}"

build: ## Build all packages
	@echo "${CYAN}🔨 Building all packages...${NC}"
	$(PNPM) build

test: ## Run all tests
	@echo "${CYAN}🧪 Running tests...${NC}"
	$(PNPM) test

lint: ## Run linting
	@echo "${CYAN}🔍 Running Biome check...${NC}"
	$(PNPM) check

format: ## Format code
	@echo "${CYAN}✨ Formatting code...${NC}"
	$(PNPM) format

typecheck: ## Run TypeScript type checking
	@echo "${CYAN}🔍 Running type check...${NC}"
	$(PNPM) turbo typecheck

# ==================== Local Development ====================
local-dev: ## Start local web development with dev API
	@echo "${CYAN}🚀 Starting local web development...${NC}"
	@cd apps/web && $(PNPM) dev
	@echo "${GREEN}🎉 Web UI ready at http://localhost:5173${NC}"
	@echo "${CYAN}Connected to dev API: https://api.your-domain.com${NC}"

local-dev-stop: ## Stop local development
	@echo "${CYAN}🛑 Stopping local services...${NC}"
	@pkill -f "react-router dev" || true
	@pkill -f "vite" || true
	@echo "${GREEN}✅ Services stopped!${NC}"

local-dev-status: ## Check status of local services
	@echo "${CYAN}📊 Local services status:${NC}"
	@echo -n "Web (port 5173): "
	@lsof -i :5173 >/dev/null 2>&1 && echo "running" || echo "not running"
	@echo -n "Dev API: "
	@curl -s https://api.your-domain.com/api/v1/health >/dev/null 2>&1 && echo "accessible" || echo "not accessible"


# ==================== GCP Setup & Authentication ====================
gcp-auth: ## Authenticate with Google Cloud
	@echo "${CYAN}🔐 Authenticating with Google Cloud...${NC}"
	gcloud auth login
	gcloud auth application-default login

gcp-setup: ## Setup GCP project and enable APIs
	@echo "${CYAN}🚀 Setting up GCP project...${NC}"
	gcloud config set project $(GCP_PROJECT_ID)
	@echo "${CYAN}📡 Enabling required APIs...${NC}"
	gcloud services enable compute.googleapis.com \
		run.googleapis.com \
		sql-component.googleapis.com \
		sqladmin.googleapis.com \
		vpcaccess.googleapis.com \
		servicenetworking.googleapis.com \
		secretmanager.googleapis.com \
		artifactregistry.googleapis.com \
		cloudbuild.googleapis.com \
		monitoring.googleapis.com \
		logging.googleapis.com
	@echo "${CYAN}📦 Creating Terraform state bucket...${NC}"
	-gsutil mb -p $(GCP_PROJECT_ID) -c STANDARD -l $(GCP_REGION) gs://$(GCP_PROJECT_ID)-terraform-state/
	gsutil versioning set on gs://$(GCP_PROJECT_ID)-terraform-state/
	@echo "${GREEN}✅ GCP setup complete!${NC}"

gcp-init: gcp-auth gcp-setup tf-init ## Initialize GCP and Terraform
	@echo "${GREEN}✅ GCP initialization complete!${NC}"

# ==================== Terraform ====================
tf-init: ## Initialize Terraform
	@echo "${CYAN}🔧 Initializing Terraform for $(ENV) environment...${NC}"
	@if [ ! -f "$(TERRAFORM_DIR)/tfvars/$(ENV)/terraform.tfvars" ]; then \
		echo "${RED}❌ Environment file not found: $(TERRAFORM_DIR)/tfvars/$(ENV)/terraform.tfvars${NC}"; \
		exit 1; \
	fi
	cd $(TERRAFORM_DIR) && terraform init \
		-backend-config="tfvars/$(ENV)/backend-config.hcl" \
		-reconfigure

tf-plan: ## Plan Terraform changes
	@echo "${CYAN}📋 Planning Terraform changes for $(ENV) environment...${NC}"
	cd $(TERRAFORM_DIR) && terraform plan \
		-var-file="tfvars/$(ENV)/terraform.tfvars"

tf-apply: ## Apply Terraform changes
	@echo "${CYAN}🚀 Applying Terraform changes for $(ENV) environment...${NC}"
	cd $(TERRAFORM_DIR) && terraform apply \
		-var-file="tfvars/$(ENV)/terraform.tfvars"

tf-destroy: ## Destroy Terraform infrastructure
	@echo "${RED}💥 Destroying Terraform infrastructure for $(ENV) environment...${NC}"
	cd $(TERRAFORM_DIR) && terraform destroy \
		-var-file="tfvars/$(ENV)/terraform.tfvars"

tf-output: ## Show Terraform outputs
	@echo "${CYAN}📊 Terraform outputs:${NC}"
	@cd $(TERRAFORM_DIR) && terraform output

gcp-infrastructure: tf-apply ## Deploy infrastructure with Terraform
	@echo "${GREEN}✅ Infrastructure deployed!${NC}"

# ==================== Docker & Container Registry ====================
gcp-docker-auth: ## Configure Docker for Artifact Registry
	@echo "${CYAN}🐳 Configuring Docker for Artifact Registry...${NC}"
	gcloud auth configure-docker $(GCP_REGION)-docker.pkg.dev

gcp-docker-build: ## Build Docker images
	@echo "${CYAN}🏗️  Building Docker images...${NC}"
	$(eval REGISTRY_URL := $(shell cd $(TERRAFORM_DIR) && terraform output -raw artifact_registry_url 2>/dev/null || echo "$(GCP_REGION)-docker.pkg.dev/$(GCP_PROJECT_ID)/workflow-app-$(ENVIRONMENT)"))
	@echo "Registry URL: $(REGISTRY_URL)"
	docker buildx build --platform linux/amd64 -f apps/api/Dockerfile -t $(REGISTRY_URL)/api:latest --load .
	docker buildx build --platform linux/amd64 -f apps/worker/Dockerfile -t $(REGISTRY_URL)/worker:latest --load .
	docker buildx build --platform linux/amd64 -f apps/web/Dockerfile -t $(REGISTRY_URL)/web:latest --load .
	@echo "${GREEN}✅ Docker images built successfully!${NC}"

gcp-docker-push: ## Push Docker images to Artifact Registry
	@echo "${CYAN}📤 Pushing images to Artifact Registry...${NC}"
	$(eval REGISTRY_URL := $(shell cd $(TERRAFORM_DIR) && terraform output -raw artifact_registry_url 2>/dev/null || echo "$(GCP_REGION)-docker.pkg.dev/$(GCP_PROJECT_ID)/workflow-app-$(ENVIRONMENT)"))
	docker push $(REGISTRY_URL)/api:latest
	docker push $(REGISTRY_URL)/worker:latest
	docker push $(REGISTRY_URL)/web:latest
	@echo "${GREEN}✅ Images pushed successfully!${NC}"

gcp-docker-build-push: ## Build and push Docker images with multi-platform support
	@echo "${CYAN}🏗️  Building and pushing Docker images (linux/amd64)...${NC}"
	$(eval REGISTRY_URL := $(shell cd $(TERRAFORM_DIR) && terraform output -raw artifact_registry_url 2>/dev/null || echo "$(GCP_REGION)-docker.pkg.dev/$(GCP_PROJECT_ID)/workflow-app-$(ENVIRONMENT)"))
	@echo "Registry URL: $(REGISTRY_URL)"
	docker buildx build --platform linux/amd64 -f apps/api/Dockerfile -t $(REGISTRY_URL)/api:latest --push .
	docker buildx build --platform linux/amd64 -f apps/worker/Dockerfile -t $(REGISTRY_URL)/worker:latest --push .
	docker buildx build --platform linux/amd64 -f apps/web/Dockerfile -t $(REGISTRY_URL)/web:latest --push .
	@echo "${GREEN}✅ Docker images built and pushed successfully!${NC}"

# ==================== Cloud Run Deployment ====================
gcp-deploy-api: ## Deploy API to Cloud Run
	@echo "${CYAN}🚀 Deploying API to Cloud Run...${NC}"
	$(eval REGISTRY_URL := $(shell cd $(TERRAFORM_DIR) && terraform output -raw artifact_registry_url || echo "$(GCP_REGION)-docker.pkg.dev/$(GCP_PROJECT_ID)/workflow-app-$(ENVIRONMENT)"))
	@if [ -z "$(REGISTRY_URL)" ]; then \
		echo "${RED}❌ Failed to get registry URL. Run 'make tf-apply' first.${NC}"; \
		exit 1; \
	fi
	gcloud run deploy workflow-app-$(ENVIRONMENT)-api \
		--image $(REGISTRY_URL)/api:latest \
		--region $(GCP_REGION)
	@echo "${CYAN}🔄 Updating traffic to latest revision...${NC}"
	gcloud run services update-traffic workflow-app-$(ENVIRONMENT)-api \
		--to-latest \
		--region $(GCP_REGION)
	@echo "${CYAN}🔄 Creating new revision to pick up updated secrets...${NC}"
	gcloud run services update workflow-app-$(ENVIRONMENT)-api \
		--region $(GCP_REGION) \
		--revision-suffix v$$(date +%s)

gcp-deploy-worker: ## Deploy Worker to Cloud Run
	@echo "${CYAN}🚀 Deploying Worker to Cloud Run...${NC}"
	$(eval REGISTRY_URL := $(shell cd $(TERRAFORM_DIR) && terraform output -raw artifact_registry_url || echo "$(GCP_REGION)-docker.pkg.dev/$(GCP_PROJECT_ID)/workflow-app-$(ENVIRONMENT)"))
	@if [ -z "$(REGISTRY_URL)" ]; then \
		echo "${RED}❌ Failed to get registry URL. Run 'make tf-apply' first.${NC}"; \
		exit 1; \
	fi
	gcloud run deploy workflow-app-$(ENVIRONMENT)-worker \
		--image $(REGISTRY_URL)/worker:latest \
		--region $(GCP_REGION)

gcp-deploy-web: ## Deploy Web SSR to Cloud Run
	@echo "${CYAN}🚀 Deploying Web SSR to Cloud Run...${NC}"
	$(eval REGISTRY_URL := $(shell cd $(TERRAFORM_DIR) && terraform output -raw artifact_registry_url || echo "$(GCP_REGION)-docker.pkg.dev/$(GCP_PROJECT_ID)/workflow-app-$(ENVIRONMENT)"))
	@if [ -z "$(REGISTRY_URL)" ]; then \
		echo "${RED}❌ Failed to get registry URL. Run 'make tf-apply' first.${NC}"; \
		exit 1; \
	fi
	gcloud run deploy workflow-app-$(ENVIRONMENT)-web \
		--image $(REGISTRY_URL)/web:latest \
		--region $(GCP_REGION) \
		--port 3000 \
		--allow-unauthenticated
	@echo "${GREEN}✅ Web SSR deployed successfully!${NC}"

gcp-upload-web-assets: ## Upload web static assets to GCS
	@echo "${CYAN}🔨 Building web application...${NC}"
	$(PNPM) build --filter=web
	@echo "${CYAN}📤 Uploading web static assets to GCS...${NC}"
	@echo "Uploading assets to gs://workflow-app-static-assets-$(ENVIRONMENT)/assets/"
	gsutil -m rsync -r -d apps/web/build/client/assets gs://workflow-app-static-assets-$(ENVIRONMENT)/assets/
	@echo "Setting cache control headers for assets..."
	gsutil -m setmeta -h "Cache-Control:public,max-age=31536000,immutable" "gs://workflow-app-static-assets-$(ENVIRONMENT)/assets/*.js"
	gsutil -m setmeta -h "Cache-Control:public,max-age=31536000,immutable" "gs://workflow-app-static-assets-$(ENVIRONMENT)/assets/*.css"
	@echo "${GREEN}✅ Static assets uploaded successfully!${NC}"

gcp-deploy: gcp-docker-build-push gcp-deploy-api gcp-deploy-worker gcp-deploy-web gcp-upload-web-assets ## Build and deploy all services
	@echo "${GREEN}✅ All services deployed successfully!${NC}"

# ==================== Database ====================
gcp-db-apply: ## Apply schema to Cloud SQL database (legacy - use gcp-db-migrate)
	@./scripts/db.sh apply

gcp-db-migrate: ## Run database migrations (recommended)
	@./scripts/db-migrate.sh migrate

gcp-db-status: ## Check database status and migrations
	@./scripts/db-migrate.sh status

gcp-db-status-legacy: ## Check database status (legacy)
	@./scripts/db.sh status

# ==================== Monitoring & Logs ====================
gcp-logs-api: ## View API logs
	@echo "${CYAN}📋 Viewing API logs...${NC}"
	gcloud logging read "resource.type=cloud_run_revision AND resource.labels.service_name=workflow-app-$(ENVIRONMENT)-api" \
		--limit 50 --format json | jq '.[] | {timestamp: .timestamp, severity: .severity, message: .jsonPayload.message}'

gcp-logs-worker: ## View Worker logs
	@echo "${CYAN}📋 Viewing Worker logs...${NC}"
	gcloud logging read "resource.type=cloud_run_revision AND resource.labels.service_name=workflow-app-$(ENVIRONMENT)-worker" \
		--limit 50 --format json | jq '.[] | {timestamp: .timestamp, severity: .severity, message: .jsonPayload.message}'

gcp-logs-errors: ## View error logs
	@echo "${CYAN}🚨 Viewing error logs...${NC}"
	gcloud logging read "resource.type=cloud_run_revision AND severity>=ERROR" \
		--limit 20 --format json | jq '.[] | {timestamp: .timestamp, service: .resource.labels.service_name, message: .jsonPayload.message}'

gcp-health: ## Check service health
	@echo "${CYAN}🏥 Checking service health...${NC}"
	$(eval API_URL := $(shell cd $(TERRAFORM_DIR) && terraform output -raw cloud_run_api_url 2>/dev/null))
	@if [ -z "$(API_URL)" ]; then \
		echo "${RED}❌ Could not get API URL. Run 'make tf-apply' first.${NC}"; \
		exit 1; \
	fi
	curl -s $(API_URL)/api/v1/health | jq .

gcp-api-traffic-update: ## Update API traffic to latest revision
	@echo "${CYAN}🔄 Updating API traffic to latest revision...${NC}"
	gcloud run services update-traffic workflow-app-$(ENVIRONMENT)-api \
		--to-latest \
		--region $(GCP_REGION)
	@echo "${GREEN}✅ Traffic updated to latest revision!${NC}"

gcp-api-revisions: ## List API revisions
	@echo "${CYAN}📋 API revisions:${NC}"
	gcloud run revisions list --service workflow-app-$(ENVIRONMENT)-api \
		--region $(GCP_REGION) \
		--format="table(metadata.name,status.traffic.percent,metadata.creationTimestamp)" \
		--limit=5

gcp-diagnostics: ## Run full diagnostics (health, logs, database connection)
	@echo "${CYAN}🔍 Running full diagnostics...${NC}"
	@echo ""
	@echo "${CYAN}1. Service Health:${NC}"
	@make gcp-health || echo "${RED}❌ Health check failed${NC}"
	@echo ""
	@echo "${CYAN}2. Recent Error Logs:${NC}"
	@make gcp-logs-errors || echo "${YELLOW}⚠️  No recent errors${NC}"
	@echo ""
	@echo "${CYAN}3. Database Connection Test:${NC}"
	@gcloud sql databases describe workflow-app --instance=workflow-app-$(ENVIRONMENT)-db --format="table(name,charset)" || echo "${RED}❌ Database connection failed${NC}"
	@echo ""
	@echo "${CYAN}4. Current API Revision:${NC}"
	@gcloud run services describe workflow-app-$(ENVIRONMENT)-api --region $(GCP_REGION) --format="value(status.latestReadyRevisionName)"
	@echo ""
	@echo "${GREEN}✅ Diagnostics complete!${NC}"

gcp-terraform-refresh: ## Refresh Terraform state and apply infrastructure updates
	@echo "${CYAN}🔄 Refreshing Terraform state...${NC}"
	@cd $(TERRAFORM_DIR) && terraform refresh -var-file=terraform.tfvars
	@echo "${CYAN}📋 Checking for infrastructure changes...${NC}"
	@cd $(TERRAFORM_DIR) && terraform plan -var-file=terraform.tfvars -compact-warnings
	@echo "${YELLOW}Run 'make tf-apply' to apply any pending changes${NC}"

# ==================== DNS & SSL ====================
gcp-dns-setup: ## Set up Cloudflare credentials locally
	@echo "${CYAN}🔐 Setting up Cloudflare credentials...${NC}"
	@cd $(TERRAFORM_DIR) && ./setup-cloudflare-local.sh

gcp-dns-apply: ## Apply DNS configuration through Terraform
	@echo "${CYAN}🌐 Updating DNS configuration...${NC}"
	@cd $(TERRAFORM_DIR) && terraform apply \
		-var-file=tfvars/$(ENV)/terraform.tfvars \
		-var-file=terraform.local.tfvars \
		-auto-approve

gcp-dns-check: ## Check current DNS resolution
	@echo "${CYAN}🔍 Checking DNS resolution...${NC}"
	@echo "dev.workflow-app.app:"
	@dig dev.workflow-app.app +short
	@echo ""
	@echo "api-dev.workflow-app.app:"
	@dig api-dev.workflow-app.app +short

gcp-ssl-status: ## Check SSL certificate status
	@echo "${CYAN}🔒 Checking SSL certificate status...${NC}"
	@gcloud compute ssl-certificates describe workflow-app-web-ssl-cert-dev --global --format="table(name,managed.status,managed.domainStatus)"

# ==================== Complete Workflows ====================
gcp-full-deploy: gcp-docker-auth gcp-deploy gcp-db-migrate gcp-health ## Complete deployment (build, deploy, migrate, verify)
	@echo "${GREEN}🎉 Full deployment complete!${NC}"

gcp-quick-deploy: ## Quick deployment (build and deploy only, no DB migration)
	@echo "${CYAN}⚡ Quick deployment starting...${NC}"
	@make gcp-docker-build-push
	@make gcp-deploy-api
	@make gcp-deploy-web
	@make gcp-upload-web-assets
	@echo "${GREEN}✅ Quick deployment complete!${NC}"

gcp-update-secrets: ## Update Secret Manager and force Cloud Run to use new values
	@echo "${CYAN}🔐 Updating secrets and forcing Cloud Run revision...${NC}"
	@cd $(TERRAFORM_DIR) && terraform apply \
		-var-file=terraform.tfvars \
		-target=google_secret_manager_secret_version.db_connection_string \
		-auto-approve
	@echo "${CYAN}🔄 Forcing API to use new secrets...${NC}"
	gcloud run services update workflow-app-$(ENVIRONMENT)-api \
		--region $(GCP_REGION) \
		--revision-suffix v$$(date +%s)
	@echo "${GREEN}✅ Secrets updated and new revision created!${NC}"

gcp-clean: tf-destroy ## Clean up all GCP resources
	@echo "${GREEN}✅ GCP resources cleaned up!${NC}"


# ==================== Help ====================
gcp-help: ## Show GCP-specific commands
	@echo '${CYAN}GCP Deployment Commands${NC}'
	@echo ''
	@echo 'Environment Variables:'
	@echo '  ${YELLOW}GCP_PROJECT_ID${NC}   - Your GCP project ID (current: $(GCP_PROJECT_ID))'
	@echo '  ${YELLOW}GCP_REGION${NC}       - GCP region (current: $(GCP_REGION))'
	@echo '  ${YELLOW}ENV${NC}              - Environment name [dev/prod] (current: $(ENV))'
	@echo ''
	@echo 'Quick Start:'
	@echo '  1. ${GREEN}make gcp-init${NC}          - Initialize GCP and Terraform'
	@echo '  2. ${GREEN}make gcp-infrastructure${NC} - Deploy infrastructure'
	@echo '  3. ${GREEN}make gcp-full-deploy${NC}    - Deploy application'
	@echo ''
	@echo 'Common Commands:'
	@grep -E '^gcp-[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  ${GREEN}%-20s${NC} %s\n", $$1, $$2}'
	@grep -E '^tf-[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  ${GREEN}%-20s${NC} %s\n", $$1, $$2}'