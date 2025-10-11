#!/bin/bash

# MinIO Local Development Setup Script
# This script configures MinIO for local development

set -e

echo "🚀 Setting up MinIO for local development..."

# Configuration
MINIO_ENDPOINT="http://127.0.0.1:9000"
MINIO_CONSOLE_URL="http://127.0.0.1:9001"
MINIO_ALIAS="local"
MINIO_ACCESS_KEY="admin"
MINIO_SECRET_KEY="admin123"
BUCKET_NAME="shopee-storage"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

print_step() {
    echo -e "${BLUE}📋 $1${NC}"
}

print_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

print_error() {
    echo -e "${RED}❌ $1${NC}"
}

# Check if MinIO client is installed
if ! command -v mc &> /dev/null; then
    print_step "Installing MinIO client..."
    
    # Detect OS
    if [[ "$OSTYPE" == "darwin"* ]]; then
        # macOS
        if command -v brew &> /dev/null; then
            brew install minio/stable/mc
        else
            print_error "Homebrew not found. Please install it or install mc manually from https://min.io/docs/minio/linux/reference/minio-mc.html"
            exit 1
        fi
    elif [[ "$OSTYPE" == "linux-gnu"* ]]; then
        # Linux
        curl -fsSL https://dl.min.io/client/mc/release/linux-amd64/mc -o mc
        chmod +x mc
        sudo mv mc /usr/local/bin/
    else
        print_error "Unsupported OS. Please install MinIO client manually from https://min.io/docs/minio/linux/reference/minio-mc.html"
        exit 1
    fi
    
    print_success "MinIO client installed"
else
    print_success "MinIO client already installed"
fi

# Wait for MinIO to be ready
print_step "Waiting for MinIO to be ready..."
timeout=30
counter=0
while ! curl -f $MINIO_ENDPOINT/minio/health/ready &>/dev/null; do
    if [ $counter -eq $timeout ]; then
        print_error "MinIO is not ready after ${timeout}s. Please make sure it's running with 'docker-compose up -d'"
        exit 1
    fi
    sleep 1
    counter=$((counter + 1))
done
print_success "MinIO is ready"

# Configure MinIO client
print_step "Configuring MinIO client..."
mc alias set $MINIO_ALIAS $MINIO_ENDPOINT $MINIO_ACCESS_KEY $MINIO_SECRET_KEY
print_success "MinIO client configured"

# Create bucket
print_step "Creating bucket '$BUCKET_NAME'..."
if mc ls $MINIO_ALIAS/$BUCKET_NAME &>/dev/null; then
    print_warning "Bucket '$BUCKET_NAME' already exists"
else
    mc mb $MINIO_ALIAS/$BUCKET_NAME
    print_success "Bucket '$BUCKET_NAME' created"
fi

# Set bucket policy for public read access to uploaded files
print_step "Setting bucket policy for public read access..."
mc anonymous set download $MINIO_ALIAS/$BUCKET_NAME/uploads/
print_success "Bucket policy set for public read access on uploads/*"

print_step "Setting bucket policy for public read access..."
mc anonymous set download $MINIO_ALIAS/$BUCKET_NAME/products/
print_success "Bucket policy set for public read access on products/*"

print_step "Setting bucket policy for public read access..."
mc anonymous set download $MINIO_ALIAS/$BUCKET_NAME/avatars/
print_success "Bucket policy set for public read access on avatars/*"

# Set bucket policy for public read access to uploaded files
print_step "Setting bucket policy for images read access..."
mc anonymous set download $MINIO_ALIAS/$BUCKET_NAME/images/*
print_success "Bucket policy set for public read access on images/*"

# Set bucket policy for public read access to uploaded files
print_step "Setting bucket policy for videos read access..."
mc anonymous set download $MINIO_ALIAS/$BUCKET_NAME/videos/*
print_success "Bucket policy set for public read access on videos/*"

# Enable versioning (optional but recommended)
print_step "Enabling bucket versioning..."
mc version enable $MINIO_ALIAS/$BUCKET_NAME
print_success "Bucket versioning enabled"

# Create uploads directory structure
print_step "Creating uploads directory structure..."
echo "test" | mc pipe $MINIO_ALIAS/$BUCKET_NAME/uploads/.keep
print_success "Uploads directory structure created"

# Display environment variables needed
print_step "Environment Variables Setup"
echo ""
echo "Add these environment variables to your .env file:"
echo ""
echo "# MinIO Configuration for Development"
echo "MINIO_ENDPOINT=$MINIO_ENDPOINT"
echo "AWS_ACCESS_KEY_ID=$MINIO_ACCESS_KEY"
echo "AWS_SECRET_ACCESS_KEY=$MINIO_SECRET_KEY"
echo "AWS_STORAGE_BUCKET_NAME=$BUCKET_NAME"
echo "AWS_REGION=us-east-1"
echo ""

# Test upload
print_step "Testing file upload..."
echo "MinIO setup test file" > /tmp/test-upload.txt
mc cp /tmp/test-upload.txt $MINIO_ALIAS/$BUCKET_NAME/uploads/test-upload.txt
rm /tmp/test-upload.txt

# Verify public access
TEST_URL="$MINIO_ENDPOINT/$BUCKET_NAME/uploads/test-upload.txt"
if curl -f -s $TEST_URL &>/dev/null; then
    print_success "Public access test successful!"
    print_success "Test file accessible at: $TEST_URL"
else
    print_error "Public access test failed. Check bucket policy."
    exit 1
fi

# Clean up test file
mc rm $MINIO_ALIAS/$BUCKET_NAME/uploads/test-upload.txt

echo ""
print_success "🎉 MinIO setup complete!"
echo ""
echo "📍 MinIO Console: $MINIO_CONSOLE_URL"
echo "📍 API Endpoint: $MINIO_ENDPOINT"
echo "📍 Bucket: $BUCKET_NAME"
echo "🔑 Access Key: $MINIO_ACCESS_KEY"
echo "🔑 Secret Key: $MINIO_SECRET_KEY"
echo ""
echo "🔧 Next steps:"
echo "1. Add the environment variables above to your .env file"
echo "2. Restart your API server"
echo "3. Test file upload through your application"
echo "" 