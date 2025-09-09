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
COPY apps/worker/package.json ./apps/worker/
COPY packages/ ./packages/

# Install dependencies
RUN pnpm install --frozen-lockfile

# Copy source files
COPY . .

# Build packages and worker
RUN pnpm run build --filter=@workflow-app/worker...

# Build with esbuild
WORKDIR /app/apps/worker
RUN pnpm run build:esbuild

# Production dependencies stage
FROM node:22-alpine AS prod-deps

# Install pnpm
RUN corepack enable && corepack prepare pnpm@latest --activate

WORKDIR /app

# Copy package files for dependency installation
COPY pnpm-lock.yaml ./
COPY pnpm-workspace.yaml ./
COPY package.json ./
COPY apps/worker/package.json ./apps/worker/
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
COPY --from=builder --chown=nodejs:nodejs /app/apps/worker/build ./apps/worker/build
COPY --from=builder --chown=nodejs:nodejs /app/apps/worker/package.json ./apps/worker/
COPY --from=prod-deps --chown=nodejs:nodejs /app/node_modules ./node_modules
COPY --from=prod-deps --chown=nodejs:nodejs /app/apps/worker/node_modules ./apps/worker/node_modules

# Create logs directory
RUN mkdir -p /app/logs && chown -R nodejs:nodejs /app/logs

# Switch to non-root user
USER nodejs

# Set environment
ENV NODE_ENV=production

# Set working directory for the app
WORKDIR /app/apps/worker

# Expose port for health checks
EXPOSE 3200

# Start the worker with HTTP server for health checks
CMD ["node", "build/worker.mjs", "start", "--port", "3200"]