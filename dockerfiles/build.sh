#!/bin/bash

# Script helper para build e gerenciamento do Docker
# Usage: ./dockerfiles/build.sh [command] [options]

set -e

DOCKERFILE="dockerfiles/production.Dockerfile"
IMAGE_NAME="shopee-api"
IMAGE_TAG="${IMAGE_TAG:-latest}"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Functions
print_usage() {
    echo "Usage: $0 [command]"
    echo ""
    echo "Commands:"
    echo "  build              Build production image (runner stage)"
    echo "  build-migrations   Build migrations image"
    echo "  build-all          Build both images"
    echo "  run                Run the API container"
    echo "  migrate            Run database migrations"
    echo "  test-build         Test build without cache"
    echo "  clean              Remove built images"
    echo "  help               Show this help message"
    echo ""
    echo "Environment variables:"
    echo "  IMAGE_TAG          Tag for the image (default: latest)"
    echo ""
    echo "Examples:"
    echo "  $0 build"
    echo "  IMAGE_TAG=v1.0.0 $0 build"
    echo "  $0 build-all"
}

build_production() {
    echo -e "${GREEN}Building production image: ${IMAGE_NAME}:${IMAGE_TAG}${NC}"
    docker build \
        -f "${DOCKERFILE}" \
        -t "${IMAGE_NAME}:${IMAGE_TAG}" \
        --target runner \
        .
    echo -e "${GREEN}✓ Production image built successfully${NC}"
}

build_migrations() {
    echo -e "${GREEN}Building migrations image: ${IMAGE_NAME}-migrations:${IMAGE_TAG}${NC}"
    docker build \
        -f "${DOCKERFILE}" \
        -t "${IMAGE_NAME}-migrations:${IMAGE_TAG}" \
        --target migrations \
        .
    echo -e "${GREEN}✓ Migrations image built successfully${NC}"
}

build_all() {
    build_production
    echo ""
    build_migrations
}

run_api() {
    echo -e "${GREEN}Running API container...${NC}"
    echo -e "${YELLOW}Note: Make sure to set environment variables or use docker-compose${NC}"
    docker run -p 3000:3000 \
        -e DATABASE_URL="${DATABASE_URL:-postgresql://localhost:5432/shopee_db}" \
        "${IMAGE_NAME}:${IMAGE_TAG}"
}

run_migrations() {
    echo -e "${GREEN}Running database migrations...${NC}"
    if [ -z "$DATABASE_URL" ]; then
        echo -e "${RED}Error: DATABASE_URL environment variable is required${NC}"
        exit 1
    fi
    docker run --rm \
        -e DATABASE_URL="${DATABASE_URL}" \
        "${IMAGE_NAME}-migrations:${IMAGE_TAG}"
    echo -e "${GREEN}✓ Migrations completed${NC}"
}

test_build() {
    echo -e "${GREEN}Testing build without cache...${NC}"
    docker build \
        -f "${DOCKERFILE}" \
        -t "${IMAGE_NAME}:test" \
        --target runner \
        --no-cache \
        .
    echo -e "${GREEN}✓ Test build successful${NC}"
}

clean_images() {
    echo -e "${YELLOW}Removing Docker images...${NC}"
    docker rmi "${IMAGE_NAME}:${IMAGE_TAG}" 2>/dev/null || true
    docker rmi "${IMAGE_NAME}-migrations:${IMAGE_TAG}" 2>/dev/null || true
    echo -e "${GREEN}✓ Images removed${NC}"
}

# Main script
case "${1:-}" in
    build)
        build_production
        ;;
    build-migrations)
        build_migrations
        ;;
    build-all)
        build_all
        ;;
    run)
        run_api
        ;;
    migrate)
        run_migrations
        ;;
    test-build)
        test_build
        ;;
    clean)
        clean_images
        ;;
    help|--help|-h)
        print_usage
        ;;
    *)
        echo -e "${RED}Error: Unknown command '${1:-}'${NC}"
        echo ""
        print_usage
        exit 1
        ;;
esac

