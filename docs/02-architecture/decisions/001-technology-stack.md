# ADR-001: Technology Stack Selection

**Status**: Accepted  
**Date**: 2025-01-22  
**Decision Makers**: workflow-app Core Team

## Context

We need to select a technology stack for building workflow-app, a no-code platform for image processing workflows. The stack must support:

- High-performance image processing
- Visual workflow editing
- Scalable architecture
- Rapid development
- Open-source friendly

## Decision

We have decided on the following technology stack:

### Backend
- **Runtime**: Node.js 22.x LTS
- **Language**: TypeScript 5.x
- **Framework**: Hono
- **Image Processing**: Sharp (libvips)
- **Queue**: Google Cloud Pub/Sub
- **Database**: PostgreSQL 15 (Cloud SQL in production)

### Frontend
- **Framework**: React 19
- **Build Tool**: Vite 6.x
- **Routing**: React Router v7 (SPA Mode with `ssr: false` configuration)
- **Workflow UI**: React Flow 12.x
- **State**: Zustand v5
- **Styling**: Tailwind CSS v4
- **UI Components**: HeroUI v2.8.0+

### Infrastructure
- **Monorepo**: Turborepo + pnpm
- **Code Quality**: Biome
- **Testing**: Vitest + Playwright
- **Containerization**: Docker

## Rationale

### Performance-First Choices

**Sharp over other image libraries**: Sharp provides the best performance through libvips, with streaming support and low memory usage.

**Hono**: Lightweight, fast, and designed for edge computing with excellent TypeScript support.

**SQLite over PostgreSQL for MVP**: SQLite reduces operational complexity while providing sufficient performance for MVP. Migration path to PostgreSQL is clear.

### Developer Experience

**TypeScript everywhere**: Ensures type safety across the entire stack and improves developer productivity.

**Biome over ESLint+Prettier**: Single tool for formatting and linting with better performance.

**pnpm over npm/yarn**: Better monorepo support, faster installations, and strict dependency management.

### Scalability Considerations

**Cloud Pub/Sub**: Managed message queue service with automatic scaling, retries, and dead letter queues.

**Modular architecture**: Each image processing node as a separate package enables independent scaling and deployment.

## Consequences

### Positive
- Fast development iteration
- Excellent performance characteristics
- Lower operational complexity for MVP
- Clear scaling path
- Strong TypeScript support throughout

### Negative
- SQLite limits concurrent writes (acceptable for MVP)
- Newer tools (Hono, Biome) have smaller communities
- React 19 is cutting edge (potential stability issues)

### Mitigation
- Design database layer for easy migration to PostgreSQL
- Maintain abstractions to swap components if needed
- Pin specific versions and test thoroughly

## Alternatives Considered

### Backend Framework
- **Fastify**: Good option, but Hono's edge-first design fits better
- **NestJS**: Too heavy for our needs

### Image Processing
- **Jimp**: Pure JavaScript but too slow
- **ImageMagick bindings**: Heavier dependencies, more complex
- **Canvas**: Not optimized for our use case

### Database
- **PostgreSQL**: Overkill for MVP, adds operational complexity
- **MongoDB**: Document model doesn't fit our relational data
- **DynamoDB**: Vendor lock-in, complex for local development

### Frontend Framework
- **Vue.js**: Smaller ecosystem for workflow editors
- **Svelte**: Less mature, fewer libraries
- **Solid.js**: Too new, limited component ecosystem

## References

- [Sharp benchmarks](https://sharp.pixelplumbing.com/performance)
- [Hono documentation](https://hono.dev/)
- [React Flow examples](https://reactflow.dev/examples)
- [SQLite When to Use](https://www.sqlite.org/whentouse.html)