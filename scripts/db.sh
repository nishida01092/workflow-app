#!/bin/bash
# Simple database script for workflow-app
# No complex logic, just direct SQL execution

set -e

# Settings
ENV="${ENVIRONMENT:-dev}"
ACTION="${1:-apply}"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
CYAN='\033[0;36m'
NC='\033[0m'

# Get database password
DB_PASSWORD=$(gcloud secrets versions access latest --secret=workflow-app-${ENV}-db-password 2>/dev/null)
if [ -z "$DB_PASSWORD" ]; then
    echo -e "${RED}Cannot get database password${NC}"
    exit 1
fi

# Get connection name
CONNECTION_NAME=$(gcloud sql instances describe workflow-app-${ENV}-db --format="value(connectionName)" 2>/dev/null)
if [ -z "$CONNECTION_NAME" ]; then
    echo -e "${RED}Cannot find database instance${NC}"
    exit 1
fi

# Start proxy
echo -e "${CYAN}Starting proxy...${NC}"
pkill -f "cloud-sql-proxy.*5433" 2>/dev/null || true
cloud-sql-proxy --port 5433 "$CONNECTION_NAME" &
PROXY_PID=$!
sleep 3

# Cleanup on exit
trap "kill $PROXY_PID 2>/dev/null || true" EXIT

# Database URL
DB_URL="postgresql://workflow-app-app@localhost:5433/workflow-app?sslmode=disable"

case "$ACTION" in
    apply)
        echo -e "${CYAN}Applying schema...${NC}"
        PGPASSWORD="$DB_PASSWORD" psql "$DB_URL" -f scripts/schema.sql
        echo -e "${GREEN}Done!${NC}"
        ;;
    status)
        echo -e "${CYAN}Database tables:${NC}"
        PGPASSWORD="$DB_PASSWORD" psql "$DB_URL" -c "\dt"
        ;;
    *)
        echo "Usage: $0 [apply|status]"
        exit 1
        ;;
esac