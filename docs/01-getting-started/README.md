# Getting Started

Welcome to workflow-app! This section will help you get up and running quickly with the platform.

## 📚 Contents

### [Installation](installation.md)
Complete installation guide for all components including prerequisites, dependencies, and platform-specific instructions.

### [Quick Start](quickstart.md)
Get workflow-app running in under 5 minutes with our quick start guide. Perfect for trying out the platform.

### [System Requirements](requirements.md)
Detailed system requirements and recommended configurations for development and production environments.

## 🚀 Quick Setup

```bash
# Clone the repository
git clone https://github.com/workflow-app/workflow-app.git
cd workflow-app

# Install dependencies
make install

# Start development servers
make dev

# Open the application
open http://localhost:5173
```

## 📋 Prerequisites

- Node.js 22.x or higher
- pnpm 10.12.4 or higher
- PostgreSQL 15 (for production) or SQLite (for development)
- Docker (optional, for containerized deployment)
- Google Cloud SDK (for GCP deployment)

## 🎯 Next Steps

After setting up your development environment:

1. Review the [Architecture Overview](../02-architecture/README.md)
2. Explore the [Development Guide](../03-development/README.md)
3. Check out the [API Reference](../09-api/reference.md)
4. Learn about [Deployment Options](../04-deployment/README.md)

## 💡 Tips

- Use `make help` to see all available commands
- Run `make test` before committing changes
- Check `make lint` to ensure code quality
- Use `make format` to auto-fix formatting issues

## 🆘 Need Help?

- Check the [FAQ](faq.md)
- Review [Common Issues](troubleshooting.md)
- Open an issue on [GitHub](https://github.com/workflow-app/workflow-app/issues)
- Contact the development team