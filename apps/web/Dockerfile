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
COPY apps/web/package.json ./apps/web/
COPY packages/tsconfig/package.json ./packages/tsconfig/

# Install dependencies
RUN pnpm install --frozen-lockfile

# Copy source files
COPY . .

# Build packages and web app
RUN pnpm run build --filter=web...

# Production stage
FROM node:22-alpine

# Install pnpm
RUN corepack enable && corepack prepare pnpm@latest --activate

# Set working directory
WORKDIR /app

# Copy workspace configuration files
COPY --from=builder /app/pnpm-lock.yaml ./
COPY --from=builder /app/pnpm-workspace.yaml ./
COPY --from=builder /app/package.json ./

# Copy web app with its dependencies and build output
COPY --from=builder /app/apps/web/build ./apps/web/build/
COPY --from=builder /app/apps/web/package.json ./apps/web/
COPY --from=builder /app/packages/tsconfig ./packages/tsconfig/
COPY --from=builder /app/node_modules ./node_modules/
COPY --from=builder /app/apps/web/node_modules ./apps/web/node_modules/

# Set working directory to web app
WORKDIR /app/apps/web

# Set environment variables
ENV NODE_ENV=production

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:${PORT:-3000} || exit 1

# Start server using npm script
CMD ["npm", "run", "start"]