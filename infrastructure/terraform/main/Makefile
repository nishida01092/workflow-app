# Terraform Makefile with Secret Manager Integration
# Usage: make [target] ENV=[dev|prod]

# Default environment
ENV ?= dev

# Color codes for output
RED := \033[0;31m
GREEN := \033[0;32m
YELLOW := \033[1;33m
BLUE := \033[0;34m
NC := \033[0m # No Color

# Get project ID from tfvars or environment
PROJECT_ID ?= $(shell grep "^project_id" tfvars/$(ENV)/terraform.tfvars 2>/dev/null | sed 's/project_id.*=.*"\(.*\)".*/\1/' || echo "$$TF_VAR_project_id")

# Secret name for tfvars
SECRET_NAME := terraform-tfvars-$(ENV)
TFVARS_FILE := terraform.tfvars
TFVARS_PATH := tfvars/$(ENV)/terraform.tfvars

.PHONY: help init plan apply destroy fmt validate clean
.PHONY: save-tfvars get-tfvars edit-tfvars show-tfvars clean-tfvars
.PHONY: secret-init secret-plan secret-apply secret-destroy

# Default target
.DEFAULT_GOAL := help

## General Commands ------------------------------------------------

help: ## Show this help message
	@echo "$(GREEN)Terraform Makefile with Secret Manager Integration$(NC)"
	@echo ""
	@echo "$(YELLOW)Usage:$(NC)"
	@echo "  make [target] ENV=[dev|prod]"
	@echo ""
	@echo "$(YELLOW)Quick Start:$(NC)"
	@echo "  make save-tfvars      # Save tfvars to Secret Manager"
	@echo "  make secret-plan      # Plan with Secret Manager"
	@echo "  make secret-apply     # Apply with Secret Manager"
	@echo ""
	@echo "$(YELLOW)Available targets:$(NC)"
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  $(BLUE)%-20s$(NC) %s\n", $$1, $$2}'

## Secret Manager Commands -----------------------------------------

save-tfvars: ## Save tfvars to Secret Manager
	@echo "$(GREEN)=== Saving terraform.tfvars to Secret Manager ===$(NC)"
	@echo "Environment: $(YELLOW)$(ENV)$(NC)"
	@echo "Project ID: $(YELLOW)$(PROJECT_ID)$(NC)"
	@if [ ! -f "$(TFVARS_PATH)" ]; then \
		echo "$(RED)Error: $(TFVARS_PATH) not found$(NC)"; \
		exit 1; \
	fi
	@echo ""
	@echo "$(GREEN)Checking if secret exists...$(NC)"
	@if gcloud secrets describe "$(SECRET_NAME)" --project="$(PROJECT_ID)" >/dev/null 2>&1; then \
		echo "$(YELLOW)Secret already exists. Creating new version...$(NC)"; \
		gcloud secrets versions add "$(SECRET_NAME)" \
			--data-file="$(TFVARS_PATH)" \
			--project="$(PROJECT_ID)"; \
	else \
		echo "$(GREEN)Creating new secret...$(NC)"; \
		gcloud secrets create "$(SECRET_NAME)" \
			--data-file="$(TFVARS_PATH)" \
			--project="$(PROJECT_ID)" \
			--replication-policy="automatic" \
			--labels="environment=$(ENV),managed-by=terraform,purpose=tfvars"; \
	fi
	@echo ""
	@echo "$(GREEN)✓ Successfully saved terraform.tfvars to Secret Manager$(NC)"
	@echo "Secret name: $(YELLOW)$(SECRET_NAME)$(NC)"
	@echo ""
	@echo "$(GREEN)Secret versions:$(NC)"
	@gcloud secrets versions list "$(SECRET_NAME)" --project="$(PROJECT_ID)" --limit=5

get-tfvars: ## Retrieve tfvars from Secret Manager to local file
	@echo "$(GREEN)Retrieving terraform.tfvars from Secret Manager...$(NC)"
	@echo "Environment: $(YELLOW)$(ENV)$(NC)"
	@echo "Project ID: $(YELLOW)$(PROJECT_ID)$(NC)"
	@gcloud secrets versions access latest \
		--secret="$(SECRET_NAME)" \
		--project="$(PROJECT_ID)" > $(TFVARS_FILE) 2>/dev/null || \
		(echo "$(RED)Failed to retrieve secret. Run 'make save-tfvars' first$(NC)" && exit 1)
	@echo "$(GREEN)✓ Retrieved terraform.tfvars$(NC)"
	@echo "$(YELLOW)Remember to delete after use: make clean-tfvars$(NC)"

edit-tfvars: ## Edit tfvars (retrieve, edit, save back)
	@echo "$(GREEN)Retrieving tfvars for editing...$(NC)"
	@$(MAKE) get-tfvars ENV=$(ENV)
	@echo "$(BLUE)Opening editor...$(NC)"
	@$${EDITOR:-vim} $(TFVARS_FILE)
	@echo ""
	@echo "$(YELLOW)Save changes to Secret Manager? [y/N]$(NC)"
	@read -r response && \
	if [ "$$response" = "y" ] || [ "$$response" = "Y" ]; then \
		gcloud secrets versions add "$(SECRET_NAME)" \
			--data-file="$(TFVARS_FILE)" \
			--project="$(PROJECT_ID)"; \
		echo "$(GREEN)✓ Saved to Secret Manager$(NC)"; \
		rm -f $(TFVARS_FILE); \
		echo "$(GREEN)✓ Local file cleaned$(NC)"; \
	else \
		echo "$(YELLOW)Changes not saved to Secret Manager$(NC)"; \
	fi

show-tfvars: ## Show current tfvars from Secret Manager
	@echo "$(GREEN)Current terraform.tfvars in Secret Manager for $(ENV):$(NC)"
	@echo "$(BLUE)===========================================$(NC)"
	@gcloud secrets versions access latest \
		--secret="$(SECRET_NAME)" \
		--project="$(PROJECT_ID)" 2>/dev/null || \
		echo "$(RED)Secret not found. Run 'make save-tfvars' first$(NC)"
	@echo "$(BLUE)===========================================$(NC)"

clean-tfvars: ## Remove local terraform.tfvars file
	@echo "$(YELLOW)Removing local terraform.tfvars...$(NC)"
	@rm -f $(TFVARS_FILE) terraform-*.tfvars
	@echo "$(GREEN)✓ Cleaned$(NC)"

## Terraform with Secret Manager -----------------------------------

secret-init: ## Initialize Terraform with backend config
	@echo "$(GREEN)Initializing Terraform for $(ENV) environment...$(NC)"
	@terraform init -backend-config=tfvars/$(ENV)/backend-config.hcl

secret-plan: clean-tfvars ## Plan with tfvars from Secret Manager
	@echo "$(GREEN)Running terraform plan with Secret Manager for $(ENV)...$(NC)"
	@echo "$(BLUE)Retrieving tfvars from Secret Manager...$(NC)"
	@gcloud secrets versions access latest \
		--secret="$(SECRET_NAME)" \
		--project="$(PROJECT_ID)" > $(TFVARS_FILE) 2>/dev/null || \
		(echo "$(RED)Error: Failed to retrieve secret $(SECRET_NAME)$(NC)" && exit 1)
	@if grep -q "enable_cloudflare_dns.*=.*true" $(TFVARS_FILE) 2>/dev/null; then \
		if [ -z "$$CLOUDFLARE_API_TOKEN" ]; then \
			echo "$(YELLOW)Warning: Cloudflare DNS is enabled but CLOUDFLARE_API_TOKEN is not set$(NC)"; \
		fi; \
	fi
	@echo "$(BLUE)Running terraform plan...$(NC)"
	@terraform plan -var-file="$(TFVARS_FILE)" || (rm -f $(TFVARS_FILE) && exit 1)
	@rm -f $(TFVARS_FILE)
	@echo "$(GREEN)✓ Plan completed$(NC)"

secret-apply: clean-tfvars ## Apply with tfvars from Secret Manager
	@echo "$(GREEN)Running terraform apply with Secret Manager for $(ENV)...$(NC)"
	@echo "$(BLUE)Retrieving tfvars from Secret Manager...$(NC)"
	@gcloud secrets versions access latest \
		--secret="$(SECRET_NAME)" \
		--project="$(PROJECT_ID)" > $(TFVARS_FILE) 2>/dev/null || \
		(echo "$(RED)Error: Failed to retrieve secret $(SECRET_NAME)$(NC)" && exit 1)
	@if grep -q "enable_cloudflare_dns.*=.*true" $(TFVARS_FILE) 2>/dev/null; then \
		if [ -z "$$CLOUDFLARE_API_TOKEN" ]; then \
			echo "$(YELLOW)Warning: Cloudflare DNS is enabled but CLOUDFLARE_API_TOKEN is not set$(NC)"; \
		fi; \
	fi
	@echo "$(BLUE)Running terraform apply...$(NC)"
	@terraform apply -var-file="$(TFVARS_FILE)" || (rm -f $(TFVARS_FILE) && exit 1)
	@rm -f $(TFVARS_FILE)
	@echo "$(GREEN)✓ Apply completed$(NC)"

secret-destroy: clean-tfvars ## Destroy with tfvars from Secret Manager
	@echo "$(RED)Running terraform destroy with Secret Manager for $(ENV)...$(NC)"
	@echo "$(RED)WARNING: This will destroy all resources! Continue? [y/N]$(NC)"
	@read -r response && \
	if [ "$$response" = "y" ] || [ "$$response" = "Y" ]; then \
		gcloud secrets versions access latest \
			--secret="$(SECRET_NAME)" \
			--project="$(PROJECT_ID)" > $(TFVARS_FILE) 2>/dev/null || \
			(echo "$(RED)Error: Failed to retrieve secret $(SECRET_NAME)$(NC)" && exit 1); \
		terraform destroy -var-file="$(TFVARS_FILE)" -auto-approve || (rm -f $(TFVARS_FILE) && exit 1); \
		rm -f $(TFVARS_FILE); \
		echo "$(GREEN)✓ Resources destroyed$(NC)"; \
	else \
		echo "$(YELLOW)Destroy cancelled$(NC)"; \
	fi

## Utility Commands ------------------------------------------------

fmt: ## Format Terraform files
	@echo "$(GREEN)Formatting Terraform files...$(NC)"
	@terraform fmt -recursive
	@echo "$(GREEN)✓ Formatted$(NC)"

validate: ## Validate Terraform configuration
	@echo "$(GREEN)Validating Terraform configuration...$(NC)"
	@terraform validate
	@echo "$(GREEN)✓ Valid$(NC)"

clean: clean-tfvars ## Clean all temporary files and directories
	@echo "$(YELLOW)Cleaning Terraform files...$(NC)"
	@rm -rf .terraform
	@rm -f .terraform.lock.hcl
	@rm -f tfplan
	@echo "$(GREEN)✓ Cleaned$(NC)"

list-secrets: ## List all terraform tfvars secrets
	@echo "$(GREEN)Terraform secrets in Secret Manager:$(NC)"
	@gcloud secrets list --filter="name:terraform-tfvars" \
		--project="$(PROJECT_ID)" \
		--format="table(name,createTime,labels)"

## Quick Workflows -------------------------------------------------

setup: ## Initial setup: create and save tfvars to Secret Manager
	@echo "$(GREEN)Setting up Terraform with Secret Manager...$(NC)"
	@if [ ! -f "$(TFVARS_PATH)" ]; then \
		echo "$(RED)Error: $(TFVARS_PATH) not found$(NC)"; \
		echo "$(YELLOW)Please create it from template first$(NC)"; \
		exit 1; \
	fi
	@$(MAKE) save-tfvars ENV=$(ENV)
	@echo "$(GREEN)✓ Setup complete! Use 'make secret-plan' to start$(NC)"

switch-env: ## Switch between environments
	@echo "$(GREEN)Switching to $(ENV) environment...$(NC)"
	@$(MAKE) clean
	@$(MAKE) secret-init ENV=$(ENV)
	@echo "$(GREEN)✓ Switched to $(ENV)$(NC)"

## CI/CD Commands --------------------------------------------------

ci-plan: ## CI/CD plan (for GitHub Actions)
	@gcloud secrets versions access latest \
		--secret="$(SECRET_NAME)" \
		--project="$(PROJECT_ID)" > $(TFVARS_FILE)
	@terraform init -backend-config=tfvars/$(ENV)/backend-config.hcl
	@terraform plan -var-file=$(TFVARS_FILE) -out=tfplan
	@rm -f $(TFVARS_FILE)

ci-apply: ## CI/CD apply (for GitHub Actions)
	@terraform apply tfplan
	@rm -f tfplan

## Development helper ----------------------------------------------

test-secret: ## Test Secret Manager connection
	@echo "$(GREEN)Testing Secret Manager connection...$(NC)"
	@echo "Project ID: $(YELLOW)$(PROJECT_ID)$(NC)"
	@echo "Secret Name: $(YELLOW)$(SECRET_NAME)$(NC)"
	@echo ""
	@echo "$(BLUE)Checking access...$(NC)"
	@if gcloud secrets describe "$(SECRET_NAME)" --project="$(PROJECT_ID)" >/dev/null 2>&1; then \
		echo "$(GREEN)✓ Secret exists and accessible$(NC)"; \
		echo ""; \
		echo "$(BLUE)Latest version info:$(NC)"; \
		gcloud secrets versions describe latest \
			--secret="$(SECRET_NAME)" \
			--project="$(PROJECT_ID)" \
			--format="table(name,createTime,state)"; \
	else \
		echo "$(YELLOW)Secret does not exist yet$(NC)"; \
		echo "Run 'make save-tfvars' to create it"; \
	fi

## Quick Setup for New Team Members / Self-Hosters ----------------

check-prerequisites: ## Check if all required tools are installed
	@echo "$(GREEN)=== Checking Prerequisites ===$(NC)"
	@echo ""
	@MISSING_DEPS=""; \
	if ! command -v gcloud >/dev/null 2>&1; then \
		MISSING_DEPS="$$MISSING_DEPS  - Google Cloud SDK\n"; \
	fi; \
	if ! command -v terraform >/dev/null 2>&1; then \
		MISSING_DEPS="$$MISSING_DEPS  - Terraform (>= 1.10.0)\n"; \
	fi; \
	if ! command -v make >/dev/null 2>&1; then \
		MISSING_DEPS="$$MISSING_DEPS  - Make\n"; \
	fi; \
	if [ -n "$$MISSING_DEPS" ]; then \
		echo "$(RED)Missing required dependencies:$(NC)"; \
		echo -e "$$MISSING_DEPS"; \
		echo ""; \
		echo "Installation guides:"; \
		echo "  - Google Cloud SDK: https://cloud.google.com/sdk/docs/install"; \
		echo "  - Terraform: https://www.terraform.io/downloads"; \
		echo "  - Make: Usually pre-installed on Unix systems"; \
		exit 1; \
	else \
		echo "$(GREEN)✓ All prerequisites installed$(NC)"; \
	fi

gcp-auth: ## Authenticate with Google Cloud
	@echo "$(GREEN)=== Authenticating with Google Cloud ===$(NC)"
	@if ! gcloud auth list --filter=status:ACTIVE --format="value(account)" >/dev/null 2>&1; then \
		echo "$(YELLOW)Running: gcloud auth login$(NC)"; \
		gcloud auth login; \
		echo "$(YELLOW)Running: gcloud auth application-default login$(NC)"; \
		gcloud auth application-default login; \
	else \
		echo "$(GREEN)✓ Already authenticated with GCP$(NC)"; \
		gcloud auth list --filter=status:ACTIVE --format="table(account,status)"; \
	fi

enable-apis: ## Enable required GCP APIs
	@echo "$(GREEN)=== Enabling Required GCP APIs ===$(NC)"
	@echo "Project ID: $(YELLOW)$(PROJECT_ID)$(NC)"
	@echo ""
	@if [ -z "$(PROJECT_ID)" ]; then \
		echo "$(RED)Error: PROJECT_ID is not set$(NC)"; \
		echo "Run: export PROJECT_ID=your-project-id"; \
		exit 1; \
	fi
	@echo "This may take a few minutes..."
	@for api in \
		cloudresourcemanager.googleapis.com \
		compute.googleapis.com \
		run.googleapis.com \
		sqladmin.googleapis.com \
		storage.googleapis.com \
		artifactregistry.googleapis.com \
		cloudbuild.googleapis.com \
		secretmanager.googleapis.com \
		pubsub.googleapis.com \
		iam.googleapis.com \
		monitoring.googleapis.com \
		logging.googleapis.com; do \
		echo -n "  Enabling $$api..."; \
		if gcloud services enable "$$api" --project="$(PROJECT_ID)" 2>/dev/null; then \
			echo " $(GREEN)✓$(NC)"; \
		else \
			echo " $(YELLOW)(already enabled or error)$(NC)"; \
		fi; \
	done
	@echo ""
	@echo "$(GREEN)✓ All required APIs processed$(NC)"

create-state-bucket: ## Create GCS bucket for Terraform state
	@echo "$(GREEN)=== Creating Terraform State Bucket ===$(NC)"
	@if [ -z "$(PROJECT_ID)" ]; then \
		echo "$(RED)Error: PROJECT_ID is not set$(NC)"; \
		exit 1; \
	fi
	@BUCKET_NAME="$(PROJECT_ID)-terraform-state"; \
	echo "Bucket name: $(YELLOW)$$BUCKET_NAME$(NC)"; \
	if ! gsutil ls -b "gs://$$BUCKET_NAME" >/dev/null 2>&1; then \
		echo "Creating bucket..."; \
		gsutil mb -p "$(PROJECT_ID)" -l "$(REGION)" "gs://$$BUCKET_NAME"; \
		gsutil versioning set on "gs://$$BUCKET_NAME"; \
		echo "$(GREEN)✓ Created state bucket$(NC)"; \
	else \
		echo "$(GREEN)✓ State bucket already exists$(NC)"; \
	fi

generate-tfvars: ## Generate terraform.tfvars from template (interactive)
	@echo "$(GREEN)=== Generating terraform.tfvars ===$(NC)"
	@echo ""
	@echo "Environment: $(YELLOW)$(ENV)$(NC)"
	@echo ""
	@if [ ! -f "terraform.tfvars.example" ]; then \
		echo "$(RED)Error: terraform.tfvars.example not found$(NC)"; \
		exit 1; \
	fi
	@mkdir -p tfvars/$(ENV)
	@echo "$(BLUE)Please provide the following information:$(NC)"
	@echo ""
	@read -p "Project ID [$(PROJECT_ID)]: " input_project; \
	PROJECT_ID=$${input_project:-$(PROJECT_ID)}; \
	read -p "App Name [myapp]: " input_app; \
	APP_NAME=$${input_app:-myapp}; \
	read -p "Region [asia-northeast1]: " input_region; \
	REGION=$${input_region:-asia-northeast1}; \
	read -p "Domain Name (optional): " DOMAIN_NAME; \
	read -p "GitHub Repo (owner/repo): " GITHUB_REPO; \
	read -p "GitHub Branch [main]: " input_branch; \
	GITHUB_BRANCH=$${input_branch:-main}; \
	read -p "Alert Email (optional): " ALERT_EMAIL; \
	if [ -n "$$DOMAIN_NAME" ]; then \
		read -p "Enable Cloudflare DNS? [y/N]: " cf_choice; \
		if [[ "$$cf_choice" =~ ^[Yy]$$ ]]; then \
			ENABLE_CF="true"; \
			read -p "Cloudflare API Token: " CF_TOKEN; \
		else \
			ENABLE_CF="false"; \
			CF_TOKEN=""; \
		fi; \
	else \
		ENABLE_CF="false"; \
		CF_TOKEN=""; \
	fi; \
	cp terraform.tfvars.example tfvars/$(ENV)/terraform.tfvars; \
	sed -i.bak \
		-e "s|your-gcp-project-id|$$PROJECT_ID|g" \
		-e "s|your-app-name|$$APP_NAME|g" \
		-e "s|your-github-username/your-repo|$$GITHUB_REPO|g" \
		-e "s|environment = \"dev\"|environment = \"$(ENV)\"|g" \
		-e "s|domain_name = \"\"|domain_name = \"$$DOMAIN_NAME\"|g" \
		-e "s|alert_email      = \"\"|alert_email      = \"$$ALERT_EMAIL\"|g" \
		-e "s|cloudflare_api_token    = \"\"|cloudflare_api_token    = \"$$CF_TOKEN\"|g" \
		-e "s|enable_cloudflare_dns   = false|enable_cloudflare_dns   = $$ENABLE_CF|g" \
		tfvars/$(ENV)/terraform.tfvars; \
	if [ "$$REGION" != "asia-northeast1" ]; then \
		sed -i.bak \
			-e "s|asia-northeast1|$$REGION|g" \
			-e "s|$$REGION-a|$$REGION-a|g" \
			tfvars/$(ENV)/terraform.tfvars; \
	fi; \
	if [ "$$GITHUB_BRANCH" != "main" ]; then \
		sed -i.bak \
			-e "s|github_branch = \"main\"|github_branch = \"$$GITHUB_BRANCH\"|g" \
			tfvars/$(ENV)/terraform.tfvars; \
	fi; \
	rm -f tfvars/$(ENV)/terraform.tfvars.bak; \
	echo ""; \
	echo "$(GREEN)✓ Created tfvars/$(ENV)/terraform.tfvars$(NC)"; \
	echo ""; \
	echo "$(YELLOW)Next: Review and save to Secret Manager with 'make save-tfvars ENV=$(ENV)'$(NC)"

create-backend-config: ## Create backend configuration for state storage
	@echo "$(GREEN)=== Creating Backend Configuration ===$(NC)"
	@if [ -z "$(PROJECT_ID)" ]; then \
		echo "$(RED)Error: PROJECT_ID is not set$(NC)"; \
		exit 1; \
	fi
	@mkdir -p tfvars/$(ENV)
	@echo "bucket = \"$(PROJECT_ID)-terraform-state\"" > tfvars/$(ENV)/backend-config.hcl
	@echo "prefix = \"workflow-app/$(ENV)\"" >> tfvars/$(ENV)/backend-config.hcl
	@echo "$(GREEN)✓ Created tfvars/$(ENV)/backend-config.hcl$(NC)"

quick-setup: check-prerequisites ## Complete setup wizard for new users
	@echo "$(BLUE)========================================$(NC)"
	@echo "$(BLUE)    Workflow App Infrastructure Setup$(NC)"
	@echo "$(BLUE)========================================$(NC)"
	@echo ""
	@echo "$(GREEN)Welcome! This wizard will help you set up the infrastructure.$(NC)"
	@echo ""
	@echo "$(YELLOW)Step 1: Environment Selection$(NC)"
	@echo "1) Development (dev) - Lower resources, cost-optimized"
	@echo "2) Production (prod) - Production-grade resources"
	@read -p "Select environment [1-2]: " env_choice; \
	case $$env_choice in \
		1) ENV_SELECTED="dev"; echo "$(BLUE)Selected: Development$(NC)";; \
		2) ENV_SELECTED="prod"; echo "$(BLUE)Selected: Production$(NC)";; \
		*) ENV_SELECTED="dev"; echo "$(YELLOW)Defaulting to: Development$(NC)";; \
	esac; \
	echo ""; \
	read -p "Enter your GCP Project ID: " PROJECT_INPUT; \
	if [ -z "$$PROJECT_INPUT" ]; then \
		echo "$(RED)Project ID is required$(NC)"; \
		exit 1; \
	fi; \
	export PROJECT_ID=$$PROJECT_INPUT; \
	gcloud config set project "$$PROJECT_ID" 2>/dev/null || true; \
	echo ""; \
	$(MAKE) gcp-auth; \
	echo ""; \
	$(MAKE) enable-apis PROJECT_ID=$$PROJECT_ID; \
	echo ""; \
	$(MAKE) create-state-bucket PROJECT_ID=$$PROJECT_ID; \
	echo ""; \
	$(MAKE) generate-tfvars ENV=$$ENV_SELECTED PROJECT_ID=$$PROJECT_ID; \
	echo ""; \
	$(MAKE) create-backend-config ENV=$$ENV_SELECTED PROJECT_ID=$$PROJECT_ID; \
	echo ""; \
	$(MAKE) save-tfvars ENV=$$ENV_SELECTED PROJECT_ID=$$PROJECT_ID; \
	echo ""; \
	$(MAKE) secret-init ENV=$$ENV_SELECTED; \
	echo ""; \
	echo "$(BLUE)========================================$(NC)"; \
	echo "$(GREEN)✅ Setup Complete!$(NC)"; \
	echo "$(BLUE)========================================$(NC)"; \
	echo ""; \
	echo "$(YELLOW)Next steps:$(NC)"; \
	echo "1. Review configuration:"; \
	echo "   $(BLUE)make show-tfvars ENV=$$ENV_SELECTED$(NC)"; \
	echo ""; \
	echo "2. Plan infrastructure:"; \
	echo "   $(BLUE)make secret-plan ENV=$$ENV_SELECTED$(NC)"; \
	echo ""; \
	echo "3. Apply infrastructure:"; \
	echo "   $(BLUE)make secret-apply ENV=$$ENV_SELECTED$(NC)"; \
	echo ""; \
	read -p "Would you like to run 'terraform plan' now? [y/N]: " plan_choice; \
	if [[ "$$plan_choice" =~ ^[Yy]$$ ]]; then \
		$(MAKE) secret-plan ENV=$$ENV_SELECTED PROJECT_ID=$$PROJECT_ID; \
	fi

onboard: quick-setup ## Alias for quick-setup (onboard new team members)

## Testing and Validation ---------------------------------------

dry-run: ## Test configuration without making changes
	@echo "$(GREEN)=== Running Dry Run Test ===$(NC)"
	@echo ""
	@echo "$(BLUE)1. Checking prerequisites...$(NC)"
	@$(MAKE) check-prerequisites
	@echo ""
	@echo "$(BLUE)2. Verifying GCP authentication...$(NC)"
	@if gcloud auth list --filter=status:ACTIVE --format="value(account)" >/dev/null 2>&1; then \
		echo "$(GREEN)✓ Authenticated as: $$(gcloud auth list --filter=status:ACTIVE --format='value(account)')$(NC)"; \
	else \
		echo "$(YELLOW)⚠ Not authenticated. Run 'make gcp-auth'$(NC)"; \
	fi
	@echo ""
	@echo "$(BLUE)3. Checking terraform configuration...$(NC)"
	@if [ -f "tfvars/$(ENV)/terraform.tfvars" ]; then \
		echo "$(GREEN)✓ tfvars exists for $(ENV)$(NC)"; \
	else \
		echo "$(YELLOW)⚠ tfvars not found. Run 'make generate-tfvars ENV=$(ENV)'$(NC)"; \
	fi
	@echo ""
	@echo "$(BLUE)4. Validating terraform syntax...$(NC)"
	@if terraform validate >/dev/null 2>&1; then \
		echo "$(GREEN)✓ Terraform configuration is valid$(NC)"; \
	else \
		echo "$(YELLOW)⚠ Terraform not initialized. Run 'make secret-init ENV=$(ENV)'$(NC)"; \
	fi
	@echo ""
	@echo "$(BLUE)5. Checking Secret Manager access...$(NC)"
	@if [ -n "$(PROJECT_ID)" ] && gcloud secrets describe "$(SECRET_NAME)" --project="$(PROJECT_ID)" >/dev/null 2>&1; then \
		echo "$(GREEN)✓ Secret Manager accessible$(NC)"; \
	else \
		echo "$(YELLOW)⚠ Secret not found or no access$(NC)"; \
	fi
	@echo ""
	@echo "$(GREEN)=== Dry Run Complete ===$(NC)"

verify-setup: ## Verify the complete setup is working
	@echo "$(GREEN)=== Verifying Setup ===$(NC)"
	@echo ""
	@ERROR_COUNT=0; \
	echo "$(BLUE)Checking required variables...$(NC)"; \
	if [ -z "$(PROJECT_ID)" ]; then \
		echo "$(RED)✗ PROJECT_ID not set$(NC)"; \
		ERROR_COUNT=$$((ERROR_COUNT + 1)); \
	else \
		echo "$(GREEN)✓ PROJECT_ID: $(PROJECT_ID)$(NC)"; \
	fi; \
	echo ""; \
	echo "$(BLUE)Checking required files...$(NC)"; \
	for file in terraform.tfvars.example variables.tf providers.tf; do \
		if [ -f "$$file" ]; then \
			echo "$(GREEN)✓ $$file exists$(NC)"; \
		else \
			echo "$(RED)✗ $$file missing$(NC)"; \
			ERROR_COUNT=$$((ERROR_COUNT + 1)); \
		fi; \
	done; \
	echo ""; \
	echo "$(BLUE)Checking tfvars directory structure...$(NC)"; \
	if [ -d "tfvars/$(ENV)" ]; then \
		echo "$(GREEN)✓ tfvars/$(ENV) directory exists$(NC)"; \
	else \
		echo "$(YELLOW)⚠ tfvars/$(ENV) directory missing (will be created)$(NC)"; \
	fi; \
	echo ""; \
	if [ $$ERROR_COUNT -eq 0 ]; then \
		echo "$(GREEN)✅ All checks passed! Ready to proceed.$(NC)"; \
	else \
		echo "$(RED)❌ $$ERROR_COUNT error(s) found. Please fix before proceeding.$(NC)"; \
		exit 1; \
	fi