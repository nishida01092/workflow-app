#!/bin/bash
# Database migration script for workflow-app
# Handles schema and migration files properly

set -e

# Settings
ENV="${ENVIRONMENT:-dev}"
ACTION="${1:-migrate}"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
CYAN='\033[0;36m'
YELLOW='\033[0;33m'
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

# Create migrations table if not exists
create_migrations_table() {
    echo -e "${CYAN}Creating migrations table...${NC}"
    PGPASSWORD="$DB_PASSWORD" psql "$DB_URL" <<-EOSQL
        CREATE TABLE IF NOT EXISTS migrations (
            id SERIAL PRIMARY KEY,
            filename VARCHAR(255) UNIQUE NOT NULL,
            applied_at TIMESTAMP DEFAULT NOW()
        );
EOSQL
}

# Apply single migration
apply_migration() {
    local file=$1
    local filename=$(basename "$file")
    
    # Check if already applied
    local applied=$(PGPASSWORD="$DB_PASSWORD" psql -t -A "$DB_URL" -c "SELECT COUNT(*) FROM migrations WHERE filename = '$filename'")
    
    if [ "$applied" = "1" ]; then
        echo -e "${YELLOW}  ⏭️  Skipping $filename (already applied)${NC}"
        return 0
    fi
    
    echo -e "${CYAN}  📝 Applying $filename...${NC}"
    if PGPASSWORD="$DB_PASSWORD" psql "$DB_URL" -f "$file"; then
        # Record migration
        PGPASSWORD="$DB_PASSWORD" psql "$DB_URL" -c "INSERT INTO migrations (filename) VALUES ('$filename')"
        echo -e "${GREEN}  ✅ Applied $filename${NC}"
        return 0
    else
        echo -e "${RED}  ❌ Failed to apply $filename${NC}"
        return 1
    fi
}

case "$ACTION" in
    migrate)
        echo -e "${CYAN}Running database migrations...${NC}"
        
        # Create migrations table
        create_migrations_table
        
        # Apply base schema first (idempotent)
        echo -e "${CYAN}Applying base schema...${NC}"
        PGPASSWORD="$DB_PASSWORD" psql "$DB_URL" -f scripts/schema.sql 2>&1 | grep -v "already exists" | grep -v "NOTICE" || true
        
        # Apply migrations in order
        if [ -d "scripts/migrations" ]; then
            for migration in scripts/migrations/*.sql; do
                if [ -f "$migration" ]; then
                    apply_migration "$migration"
                fi
            done
        fi
        
        echo -e "${GREEN}✅ All migrations completed!${NC}"
        ;;
        
    status)
        echo -e "${CYAN}Database status:${NC}"
        echo -e "${CYAN}Tables:${NC}"
        PGPASSWORD="$DB_PASSWORD" psql "$DB_URL" -c "\dt"
        echo -e "${CYAN}Applied migrations:${NC}"
        PGPASSWORD="$DB_PASSWORD" psql "$DB_URL" -c "SELECT filename, applied_at FROM migrations ORDER BY applied_at"
        ;;
        
    rollback)
        echo -e "${RED}Rollback not implemented yet${NC}"
        exit 1
        ;;
        
    *)
        echo "Usage: $0 [migrate|status|rollback]"
        exit 1
        ;;
esac