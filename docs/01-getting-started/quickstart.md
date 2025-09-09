# Quick Start Guide

Get workflow-app running in under 5 minutes! This guide assumes you have the basic prerequisites installed.

## 🚀 5-Minute Setup

### Step 1: Clone and Install

```bash
# Clone the repository
git clone https://github.com/workflow-app/workflow-app.git
cd workflow-app

# Install dependencies (includes all packages)
make install
```

### Step 2: Start Development Environment

```bash
# Start all services with one command
make dev
```

This starts:
- **Web UI**: http://localhost:5173
- **API Server**: http://localhost:3100
- **Worker Service**: Background job processor

### Step 3: Create Your First Workflow

1. Open http://localhost:5173 in your browser
2. Click "Create Workflow"
3. Add nodes from the sidebar:
   - Drag an "Image Input" node
   - Add a "Resize" node
   - Connect them by dragging from output to input
4. Configure node parameters
5. Click "Save" and then "Run"

## 📦 Using Docker (Alternative)

```bash
# Build and run with Docker Compose
docker-compose up

# Access the application
open http://localhost:5173
```

## 🎯 Try These Examples

### Example 1: Image Resizing Workflow

```json
{
  "name": "Simple Resize",
  "nodes": [
    {
      "type": "image-input",
      "config": {
        "url": "https://example.com/image.jpg"
      }
    },
    {
      "type": "resize",
      "config": {
        "width": 800,
        "height": 600
      }
    }
  ]
}
```

### Example 2: Multi-Step Processing

```json
{
  "name": "Process and Upload",
  "nodes": [
    {
      "type": "image-input",
      "config": {
        "url": "https://example.com/image.jpg"
      }
    },
    {
      "type": "resize",
      "config": {
        "width": 1200,
        "height": 800
      }
    },
    {
      "type": "optimize",
      "config": {
        "quality": 85,
        "format": "webp"
      }
    },
    {
      "type": "cloudinary-upload",
      "config": {
        "folder": "processed"
      }
    }
  ]
}
```

## 🛠️ Useful Commands

```bash
# View all available commands
make help

# Run tests
make test

# Format code
make format

# Check code quality
make lint

# Build for production
make build

# Clean everything
make clean
```

## 📊 Monitoring Your Workflows

1. **Workflow List**: View all workflows at http://localhost:5173/workflows
2. **Execution History**: Check run status and logs
3. **API Explorer**: Test endpoints at http://localhost:3100/docs

## 🔧 Configuration

### Environment Variables

Create a `.env` file for local development:

```env
# API Configuration
API_PORT=3100
NODE_ENV=development

# Database (SQLite for development)
DATABASE_PATH=./data/workflow-app.db

# Optional: PostgreSQL for production-like setup
# DATABASE_URL=postgresql://workflow-app:workflow-app@localhost:5432/workflow-app
```

### Using PostgreSQL Instead of SQLite

```bash
# Start PostgreSQL
docker run -d --name postgres \
  -e POSTGRES_USER=workflow-app \
  -e POSTGRES_PASSWORD=workflow-app \
  -e POSTGRES_DB=workflow-app \
  -p 5432:5432 \
  postgres:15

# Update environment
export DATABASE_URL="postgresql://workflow-app:workflow-app@localhost:5432/workflow-app"

# Run migrations
make db:migrate

# Start services
make dev
```

## 🎓 Learning Resources

### Understand the Architecture
- [System Overview](../02-architecture/system-overview.md)
- [Node System Design](../02-architecture/node-system/unified-design.md)

### Build Custom Nodes
- [Node Implementation Guide](../07-nodes/implementation-plan.md)
- [Node Specifications](../07-nodes/README.md)

### Deploy to Production
- [GCP Deployment Guide](../04-deployment/gcp/deployment-guide.md)
- [Docker Deployment](../04-deployment/README.md)

## 🐛 Troubleshooting

### Service Won't Start

```bash
# Check if ports are in use
lsof -i :3100
lsof -i :5173

# Kill conflicting processes
kill -9 $(lsof -t -i:3100)
kill -9 $(lsof -t -i:5173)
```

### Build Errors

```bash
# Clean and rebuild
make clean
make install
make build
```

### Database Issues

```bash
# Reset database
rm -rf apps/api/data/workflow-app.db
make db:migrate
```

## ✅ Success Checklist

You're ready when you can:
- [ ] Access the web UI at http://localhost:5173
- [ ] See the API docs at http://localhost:3100/docs
- [ ] Create and save a workflow
- [ ] Execute a workflow successfully
- [ ] View execution logs

## 🚢 Next Steps

Now that you have workflow-app running:

1. **Explore Features**: Try different node types and configurations
2. **Read the Docs**: Deep dive into [architecture](../02-architecture/README.md)
3. **Customize**: Build your own nodes following the [guide](../07-nodes/implementation-plan.md)
4. **Deploy**: Set up production on [GCP](../04-deployment/gcp/deployment-guide.md)
5. **Contribute**: Follow the [development setup](../03-development/setup.md) to start contributing

---

Need help? Open an issue on [GitHub](https://github.com/workflow-app/workflow-app/issues) or check the [FAQ](faq.md).