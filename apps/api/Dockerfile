# Build stage
FROM node:22-alpine AS builder

# Install pnpm
RUN corepack enable && corepack prepare pnpm@latest --activate

# Set working directory
WORKDIR /app

# Copy workspace files
COPY pnpm-lock.yaml ./
COPY pnpm-workspace.yaml ./
COPY package.json ./
COPY turbo.json ./

# Copy package files
COPY apps/api/package.json ./apps/api/
COPY packages/ ./packages/

# Install dependencies
RUN pnpm install --frozen-lockfile

# Copy source files
COPY . .

# Build packages and API
RUN pnpm run build --filter=@workflow-app/api...

# Generate database and TypeSpec files
WORKDIR /app/apps/api

# Build with esbuild
RUN pnpm run build:esbuild
# Skip db:generate as it requires DATABASE_URL at runtime
# RUN pnpm run db:generate
# Skip typespec:compile as it's not needed for production
# RUN pnpm run typespec:compile

# No sed needed - TypeScript handles ES modules correctly

# Production dependencies stage
FROM node:22-alpine AS prod-deps

# Install pnpm
RUN corepack enable && corepack prepare pnpm@latest --activate

WORKDIR /app

# Copy package files for dependency installation
COPY pnpm-lock.yaml ./
COPY pnpm-workspace.yaml ./
COPY package.json ./
COPY apps/api/package.json ./apps/api/
COPY packages/*/package.json ./packages/*/

# Install only production dependencies
RUN pnpm install --prod --frozen-lockfile

# Production stage
FROM node:22-alpine AS production

# Create non-root user
RUN addgroup -g 1001 -S nodejs && adduser -S nodejs -u 1001

# Set working directory
WORKDIR /app

# Copy built application and production dependencies
COPY --from=builder --chown=nodejs:nodejs /app/apps/api/dist ./apps/api/dist
COPY --from=builder --chown=nodejs:nodejs /app/apps/api/build ./apps/api/build
COPY --from=builder --chown=nodejs:nodejs /app/apps/api/package.json ./apps/api/
COPY --from=prod-deps --chown=nodejs:nodejs /app/node_modules ./node_modules
COPY --from=prod-deps --chown=nodejs:nodejs /app/apps/api/node_modules ./apps/api/node_modules

# Create data directory for SQLite (if needed)
RUN mkdir -p /app/data && chown -R nodejs:nodejs /app/data

# Create logs directory
RUN mkdir -p /app/logs && chown -R nodejs:nodejs /app/logs

# Switch to non-root user
USER nodejs

# Set environment
ENV NODE_ENV=production

# Set working directory for the app
WORKDIR /app/apps/api

# Set the entrypoint to the CLI
ENTRYPOINT ["node", "build/cmd/cli.mjs"]

# Default command - starts the server
CMD ["server"]