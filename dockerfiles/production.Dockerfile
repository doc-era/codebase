# Base stage - clean Node.js image for reuse
FROM node:22-alpine AS base

# API Base stage - system dependencies for API
FROM base AS api-base

RUN apk add --no-cache \
    bash \
    curl \
    tesseract-ocr \
    tesseract-ocr-data-por \
    vips-dev \
    build-base \
    gcc \
    g++ \
    make \
    python3 \
    qpdf \
    cairo-dev \
    pango-dev \
    giflib-dev \
    libjpeg-turbo-dev \
    librsvg-dev \
    fontconfig \
    ttf-dejavu \
    ttf-liberation \
    ttf-opensans && \
    fc-cache -f -v

# Dependencies stage - install all dependencies
FROM api-base AS api-deps

WORKDIR /app

# Enable pnpm
RUN corepack enable

# Copy workspace configuration files
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json ./apps/api/

# Install dependencies without building native modules
RUN pnpm install --frozen-lockfile --ignore-scripts

# Fix canvas compilation issue with Node.js 22
# Add missing #include <cstdint> to FontParser.cc before compilation
RUN find node_modules/.pnpm -name "FontParser.cc" -path "*/canvas@*/src/FontParser.cc" -exec sh -c 'if ! grep -q "#include <cstdint>" "$1"; then sed -i "1i#include <cstdint>" "$1"; fi' _ {} \;

# Rebuild native modules (including canvas) with the fix applied
RUN pnpm rebuild canvas

# Builder stage - compile TypeScript
FROM api-deps AS api-builder

WORKDIR /app

# Copy source code
COPY . .

# Build API
RUN cd apps/api && pnpm build

# Migrations stage - separate stage for running migrations
FROM api-deps AS api-migrations

WORKDIR /app

# Copy source code and migrations
COPY apps/api/db ./apps/api/db
COPY apps/api/config ./apps/api/config
COPY apps/api/.sequelizerc ./apps/api/.sequelizerc

# This stage can be run with: docker run --rm <image> migrations
ENTRYPOINT ["sh", "-c", "cd apps/api && pnpm db:migrate"]

# Production dependencies stage - prune devDependencies
FROM api-deps AS api-prod-deps

WORKDIR /app

# Remove devDependencies keeping only production dependencies
RUN pnpm prune --prod

# Runner stage - production image
FROM api-base AS api-runner

WORKDIR /app

# Enable pnpm
RUN corepack enable

# Copy workspace configuration
COPY --from=api-prod-deps /app/package.json /app/pnpm-lock.yaml /app/pnpm-workspace.yaml ./
COPY --from=api-prod-deps /app/apps/api/package.json ./apps/api/

# Copy production dependencies from pruned stage
COPY --from=api-prod-deps /app/node_modules ./node_modules
COPY --from=api-prod-deps /app/apps/api/node_modules ./apps/api/node_modules

# Copy compiled code from builder
COPY --from=api-builder /app/apps/api/dist ./apps/api/dist

# Copy migrations for potential runtime execution
COPY --from=api-builder /app/apps/api/db ./apps/api/db
COPY --from=api-builder /app/apps/api/config ./apps/api/config

# Copy entrypoint script
COPY --from=api-builder /app/apps/api/scripts/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh

# Ensure /tmp directory has correct permissions for os.tmpdir()
RUN chmod 1777 /tmp

# Make entrypoint executable
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

# Use non-root user
USER node

# Expose API port
EXPOSE 3000

# Start application via entrypoint
CMD ["/usr/local/bin/docker-entrypoint.sh"]

# ============================================
# WEB STAGES
# ============================================

# Web Base stage - system dependencies for Web (needed for canvas compilation)
FROM base AS web-base

RUN apk add --no-cache \
    build-base \
    gcc \
    g++ \
    make \
    python3 \
    cairo-dev \
    pango-dev \
    giflib-dev \
    libjpeg-turbo-dev \
    librsvg-dev

# Web dependencies stage - install all dependencies
FROM web-base AS web-deps

WORKDIR /app

# Enable pnpm
RUN corepack enable

# Copy workspace configuration files
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json ./apps/web/

# Install dependencies without building native modules
RUN pnpm install --frozen-lockfile --ignore-scripts

# Fix canvas compilation issue with Node.js 22
# Add missing #include <cstdint> to FontParser.cc before compilation
RUN find node_modules/.pnpm -name "FontParser.cc" -path "*/canvas@*/src/FontParser.cc" -exec sh -c 'if ! grep -q "#include <cstdint>" "$1"; then sed -i "1i#include <cstdint>" "$1"; fi' _ {} \;

# Rebuild native modules (including canvas) with the fix applied
RUN pnpm rebuild canvas

# Web builder stage - compile Next.js
FROM web-deps AS web-builder

WORKDIR /app

# Copy source code
COPY apps/web ./apps/web
COPY turbo.json ./

# Build arguments for Next.js environment variables
ENV NEXT_TELEMETRY_DISABLED=1

# Build web app
RUN cd apps/web && pnpm build

# Web production dependencies stage - prune devDependencies
FROM web-deps AS web-prod-deps

WORKDIR /app

# Remove devDependencies keeping only production dependencies
RUN pnpm prune --prod

# Web runner stage - production image
FROM base AS web-runner

WORKDIR /app

# Enable pnpm
RUN corepack enable

# Copy workspace configuration
COPY --from=web-prod-deps /app/package.json /app/pnpm-lock.yaml /app/pnpm-workspace.yaml ./
COPY --from=web-prod-deps /app/apps/web/package.json ./apps/web/

# Copy production dependencies from pruned stage
COPY --from=web-prod-deps /app/node_modules ./node_modules
COPY --from=web-prod-deps /app/apps/web/node_modules ./apps/web/node_modules

# Copy built Next.js application
COPY --from=web-builder /app/apps/web/.next ./apps/web/.next
COPY --from=web-builder /app/apps/web/public ./apps/web/public
COPY --from=web-builder /app/apps/web/next.config.ts ./apps/web/

# Use non-root user
USER node

# Expose web port
EXPOSE 3000

# Set production environment
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

# Set working directory to web app
WORKDIR /app/apps/web

# Start Next.js application
CMD ["npm", "start"]