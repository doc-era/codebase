#!/bin/bash

# Script helper para build e gerenciamento do Docker
# Usage: ./dockerfiles/build.sh [command] [options]

set -e

DOCKERFILE="dockerfiles/production.Dockerfile"
API_IMAGE_NAME="shopee-api"
WEB_IMAGE_NAME="shopee-web"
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
    echo "  build-api          Build API production image"
    echo "  build-web          Build Web production image"
    echo "  build-migrations   Build migrations image"
    echo "  build-all          Build all images (API + Web + Migrations)"
    echo "  run-api            Run the API container"
    echo "  run-web            Run the Web container"
    echo "  migrate            Run database migrations"
    echo "  test-build-api     Test API build without cache"
    echo "  test-build-web     Test Web build without cache"
    echo "  clean              Remove built images"
    echo "  help               Show this help message"
    echo ""
    echo "Environment variables:"
    echo "  IMAGE_TAG          Tag for the image (default: latest)"
    echo ""
    echo "Examples:"
    echo "  $0 build-api"
    echo "  $0 build-web"
    echo "  IMAGE_TAG=v1.0.0 $0 build-all"
}

build_api() {
    echo -e "${GREEN}Building API production image: ${API_IMAGE_NAME}:${IMAGE_TAG}${NC}"
    docker build \
        -f "${DOCKERFILE}" \
        -t "${API_IMAGE_NAME}:${IMAGE_TAG}" \
        --target api-runner \
        .
    echo -e "${GREEN}✓ API image built successfully${NC}"
}

build_web() {
    echo -e "${GREEN}Building Web production image: ${WEB_IMAGE_NAME}:${IMAGE_TAG}${NC}"
    
    # Check if required build args are set
    if [ -z "$NEXT_PUBLIC_API_URL" ]; then
        echo -e "${YELLOW}Warning: NEXT_PUBLIC_API_URL not set, using default${NC}"
        NEXT_PUBLIC_API_URL="http://localhost:3030"
    fi
    
    if [ -z "$NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY" ]; then
        echo -e "${YELLOW}Warning: NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY not set${NC}"
    fi
    
    docker build \
        -f "${DOCKERFILE}" \
        -t "${WEB_IMAGE_NAME}:${IMAGE_TAG}" \
        --target web-runner \
        --build-arg NEXT_PUBLIC_API_URL="${NEXT_PUBLIC_API_URL}" \
        --build-arg NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY="${NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY}" \
        .
    echo -e "${GREEN}✓ Web image built successfully${NC}"
}

build_migrations() {
    echo -e "${GREEN}Building migrations image: ${API_IMAGE_NAME}-migrations:${IMAGE_TAG}${NC}"
    docker build \
        -f "${DOCKERFILE}" \
        -t "${API_IMAGE_NAME}-migrations:${IMAGE_TAG}" \
        --target api-migrations \
        .
    echo -e "${GREEN}✓ Migrations image built successfully${NC}"
}

build_all() {
    build_api
    echo ""
    build_web
    echo ""
    build_migrations
}

run_api() {
    echo -e "${GREEN}Running API container...${NC}"
    echo -e "${YELLOW}Note: Make sure to set environment variables or use docker-compose${NC}"
    docker run -p 3030:3000 \
        -e DATABASE_URL="${DATABASE_URL:-postgresql://localhost:5432/shopee_db}" \
        "${API_IMAGE_NAME}:${IMAGE_TAG}"
}

run_web() {
    echo -e "${GREEN}Running Web container...${NC}"
    echo -e "${YELLOW}Note: Make sure API is running${NC}"
    docker run -p 3000:3000 \
        -e NEXT_PUBLIC_API_URL="${NEXT_PUBLIC_API_URL:-http://localhost:3030}" \
        "${WEB_IMAGE_NAME}:${IMAGE_TAG}"
}

run_migrations() {
    echo -e "${GREEN}Running database migrations...${NC}"
    if [ -z "$DATABASE_URL" ]; then
        echo -e "${RED}Error: DATABASE_URL environment variable is required${NC}"
        exit 1
    fi
    docker run --rm \
        -e DATABASE_URL="${DATABASE_URL}" \
        "${API_IMAGE_NAME}-migrations:${IMAGE_TAG}"
    echo -e "${GREEN}✓ Migrations completed${NC}"
}

test_build_api() {
    echo -e "${GREEN}Testing API build without cache...${NC}"
    docker build \
        -f "${DOCKERFILE}" \
        -t "${API_IMAGE_NAME}:test" \
        --target api-runner \
        --no-cache \
        .
    echo -e "${GREEN}✓ API test build successful${NC}"
}

test_build_web() {
    echo -e "${GREEN}Testing Web build without cache...${NC}"
    
    # Use default values for test build
    NEXT_PUBLIC_API_URL="${NEXT_PUBLIC_API_URL:-http://localhost:3030}"
    NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY="${NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY:-}"
    
    docker build \
        -f "${DOCKERFILE}" \
        -t "${WEB_IMAGE_NAME}:test" \
        --target web-runner \
        --build-arg NEXT_PUBLIC_API_URL="${NEXT_PUBLIC_API_URL}" \
        --build-arg NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY="${NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY}" \
        --no-cache \
        .
    echo -e "${GREEN}✓ Web test build successful${NC}"
}

clean_images() {
    echo -e "${YELLOW}Removing Docker images...${NC}"
    docker rmi "${API_IMAGE_NAME}:${IMAGE_TAG}" 2>/dev/null || true
    docker rmi "${WEB_IMAGE_NAME}:${IMAGE_TAG}" 2>/dev/null || true
    docker rmi "${API_IMAGE_NAME}-migrations:${IMAGE_TAG}" 2>/dev/null || true
    echo -e "${GREEN}✓ Images removed${NC}"
}

# Main script
case "${1:-}" in
    build-api)
        build_api
        ;;
    build-web)
        build_web
        ;;
    build-migrations)
        build_migrations
        ;;
    build-all)
        build_all
        ;;
    run-api)
        run_api
        ;;
    run-web)
        run_web
        ;;
    migrate)
        run_migrations
        ;;
    test-build-api)
        test_build_api
        ;;
    test-build-web)
        test_build_web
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

