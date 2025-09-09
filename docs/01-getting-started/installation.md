# Installation Guide

## Prerequisites

### Required Software

- **Node.js**: Version 22.x or higher
- **pnpm**: Version 10.12.4 or higher
- **Git**: Version 2.x or higher

### Optional Software

- **Docker**: For containerized deployment
- **PostgreSQL**: Version 15 for production database
- **Google Cloud SDK**: For GCP deployment

## Installation Steps

### 1. Clone the Repository

```bash
git clone https://github.com/workflow-app/workflow-app.git
cd workflow-app
```

### 2. Install Dependencies

```bash
# Using Makefile (recommended)
make install

# Or using pnpm directly
pnpm install
```

### 3. Database Setup

#### Development (SQLite)

```bash
# SQLite is configured by default for development
# Database file will be created automatically at apps/api/data/workflow-app.db
```

#### Production (PostgreSQL)

```bash
# Start PostgreSQL with Docker
docker run -d --name postgres \
  -e POSTGRES_USER=workflow-app \
  -e POSTGRES_PASSWORD=workflow-app \
  -e POSTGRES_DB=workflow-app \
  -p 5432:5432 \
  postgres:15

# Set environment variable
export DATABASE_URL="postgresql://workflow-app:workflow-app@localhost:5432/workflow-app"
```

### 4. Build the Project

```bash
# Build all packages
make build

# Or build specific components
pnpm build:api
pnpm build:web
pnpm build:worker
```

### 5. Start Development Servers

```bash
# Start all services
make dev

# Or start individually
pnpm dev:api    # API server on port 3100
pnpm dev:web    # Web app on port 5173
pnpm dev:worker # Worker service
```

## Platform-Specific Instructions

### macOS

```bash
# Install Node.js and pnpm
brew install node@22
npm install -g pnpm

# Install PostgreSQL (optional)
brew install postgresql@15
```

### Linux (Ubuntu/Debian)

```bash
# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install pnpm
npm install -g pnpm

# Install PostgreSQL (optional)
sudo apt-get install postgresql-15
```

### Windows (WSL2 Recommended)

```bash
# Install WSL2 first, then follow Linux instructions
wsl --install

# Or use native Windows with Node.js installer
# Download from: https://nodejs.org/
```

## Verification

### Check Installation

```bash
# Verify Node.js
node --version  # Should show v22.x.x

# Verify pnpm
pnpm --version  # Should show 10.12.4 or higher

# Verify build
make test  # Run tests to ensure everything works
```

### Access Applications

- **Web Application**: http://localhost:5173
- **API Server**: http://localhost:3100
- **API Documentation**: http://localhost:3100/docs

## Troubleshooting

### Common Issues

#### Port Already in Use

```bash
# Find and kill process using port
lsof -i :3100  # Find process
kill -9 <PID>  # Kill process
```

#### Permission Errors

```bash
# Fix npm permissions
sudo chown -R $(whoami) ~/.npm
sudo chown -R $(whoami) /usr/local/lib/node_modules
```

#### Build Failures

```bash
# Clean and rebuild
make clean
make install
make build
```

## Next Steps

- Continue to [Quick Start](quickstart.md)
- Review [System Requirements](requirements.md)
- Explore [Development Guide](../03-development/README.md)