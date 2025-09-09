# workflow-app Project Overview

## What is workflow-app?

workflow-app is a **no-code platform for orchestrating external AI and cloud services** to build automated image processing workflows. Unlike traditional image processing tools, workflow-app focuses exclusively on **integrating external services** through a BYOK (Bring Your Own Key) model, where users connect their own API accounts for services like Cloudinary, OpenAI, Google Drive, and more. The platform enables users to create visual pipelines that automatically process images through these external services, triggered by webhooks or events, without writing any code or managing infrastructure.

## Key Features

- **External Service Integration Focus**: No local image processing - all operations delegated to external services
- **BYOK (Bring Your Own Key) Model**: Users securely connect their own API accounts
- **Visual Workflow Editor**: Drag-and-drop interface using React Flow
- **Event-Driven Processing**: Triggered by webhooks or external events
- **Zero Infrastructure Management**: No image storage or processing on our servers
- **Secure API Key Management**: Client-side encryption for API credentials
- **Cloud-Native Orchestration**: Deployed on Google Cloud Platform for reliable service coordination

## Target Users

- **Web Designers**: Automate image optimization for web assets
- **E-commerce Operators**: Batch process product images
- **Marketers**: Automate social media image preparation
- **Developers**: Build image processing pipelines for applications

## Current Status

**Phase**: MVP Development (v0.1)
**Environment**: Development deployed on GCP

### Completed Features
- ✅ Clean Architecture API implementation
- ✅ Visual workflow editor with React Flow
- ✅ External service integration nodes (Cloudinary, OpenAI, Google Drive, Slack)
- ✅ BYOK model with secure API key management
- ✅ PostgreSQL database with Drizzle ORM
- ✅ GCP deployment infrastructure (Cloud Run, Cloud SQL)
- ✅ SSR migration for web application
- ✅ Pub/Sub integration for service orchestration

### In Progress
- 🔄 Additional external service integrations (Remove.bg, Stable Diffusion, AWS S3)
- 🔄 Workflow execution monitoring dashboard
- 🔄 Service orchestration optimization

### Planned Features
- User authentication and multi-tenancy
- Additional AI service integrations (Anthropic Claude Vision, Azure AI)
- Advanced workflow scheduling and triggers
- Team collaboration and API key sharing
- Cost tracking per external service usage

## Quick Links

- [Technical Specifications](./technical-specifications.md)
- [Architecture Overview](./architecture/overview.md)
- [Implementation Roadmap](./implementation-roadmap.md)
- [Deployment Guide](./deployment/deployment-guide.md)
- [Getting Started Guide](./guides/getting-started.md)