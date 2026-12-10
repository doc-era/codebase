# Base stage - clean Node.js image for reuse
FROM node:22-alpine AS base

# API Base stage - toolchain and headers to compile native modules (canvas, bcrypt)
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

# API Runtime stage - only the shared libraries and tools the API needs at run time
# (no compiler, python or -dev headers). Keep in sync with what api-base builds against.
FROM base AS api-runtime

RUN apk add --no-cache \
    bash \
    curl \
    tesseract-ocr \
    tesseract-ocr-data-por \
    qpdf \
    cairo \
    pango \
    pixman \
    giflib \
    libjpeg-turbo \
    librsvg \
    fontconfig \
    ttf-dejavu \
    ttf-liberation \
    ttf-opensans && \
    fc-cache -f

# Dependencies stage - install all dependencies
FROM api-base AS api-deps

WORKDIR /app

# Enable pnpm
RUN corepack enable

# Copy workspace configuration files
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json ./apps/api/
COPY packages/i18n ./packages/i18n

# Install all dependencies (including devDependencies for build)
# canvas@3.2.0 omits <cstdint>, which newer Alpine GCC requires
RUN CXXFLAGS="-include cstdint" pnpm install --frozen-lockfile

# Builder stage - compile TypeScript
FROM api-deps AS api-builder

WORKDIR /app

# Copy source code
COPY . .

# Build API
RUN cd apps/api && pnpm build

# Production dependencies stage - prune devDependencies
FROM api-deps AS api-prod-deps

WORKDIR /app

# Remove devDependencies keeping only production dependencies
RUN pnpm prune --prod

# Migrations stage - runs sequelize-cli (a production dependency) as a non-root user
FROM api-runtime AS api-migrations

WORKDIR /app

COPY --from=api-prod-deps /app ./
COPY apps/api/db ./apps/api/db
COPY apps/api/config ./apps/api/config
COPY apps/api/.sequelizerc ./apps/api/.sequelizerc

USER node

# Calls the binary directly: pnpm (via corepack) would try to download itself
# into the non-root user's home at run time.
# This stage can be run with: docker run --rm <image>
ENTRYPOINT ["sh", "-c", "cd apps/api && exec ./node_modules/.bin/sequelize-cli db:migrate"]

# Runner stage - production image
FROM api-runtime AS api-runner

WORKDIR /app

# Copy entire app from api-prod-deps in one go so pnpm node_modules layout (and built canvas) is preserved
COPY --from=api-prod-deps /app ./

# Overlay built artifacts from builder (api-prod-deps has no dist/source)
COPY --from=api-builder /app/apps/api/dist ./apps/api/dist
COPY --from=api-builder /app/apps/api/db ./apps/api/db
COPY --from=api-builder /app/apps/api/config ./apps/api/config
COPY --from=api-builder /app/apps/api/scripts/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh

# Ensure /tmp directory has correct permissions for os.tmpdir()
RUN chmod 1777 /tmp

# Make entrypoint executable
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

# Sentry release (the commit SHA, set by CI). Last, so it does not bust the cache above.
ARG SENTRY_RELEASE
ENV SENTRY_RELEASE=${SENTRY_RELEASE}

# Use non-root user
USER node

# Expose API port
EXPOSE 3000

# Start application via entrypoint
CMD ["/usr/local/bin/docker-entrypoint.sh"]

# ============================================
# WEB STAGES (local development only)
# ============================================
# Production web runs on Vercel. These stages back the `web.docera.local`
# service in docker-compose.yml (target: web-deps), which runs `next dev`.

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
COPY packages/i18n ./packages/i18n

# Install all dependencies (including devDependencies for build)
# canvas@3.2.0 omits <cstdint>, which newer Alpine GCC requires
RUN CXXFLAGS="-include cstdint" pnpm install --frozen-lockfile

# ============================================
# PORTAL STAGES (local development only)
# ============================================
# Client portal (apps/portal). Production runs on Vercel, like the web app.
# These stages back the `portal.docera.local` service in docker-compose.yml
# (target: portal-deps), which runs `next dev`. pdfjs-dist pulls the optional
# native `canvas` module, so it builds on web-base (Alpine toolchain + cairo).

# Portal dependencies stage - install all dependencies
FROM web-base AS portal-deps

WORKDIR /app

# Enable pnpm
RUN corepack enable

# Copy workspace configuration files
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/portal/package.json ./apps/portal/
COPY packages/i18n ./packages/i18n

# canvas@3.2.0 omits <cstdint>, which newer Alpine GCC requires
RUN CXXFLAGS="-include cstdint" pnpm install --frozen-lockfile
