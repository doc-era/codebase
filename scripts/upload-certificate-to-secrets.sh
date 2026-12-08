#!/bin/bash

# Upload Certificate to AWS Secrets Manager
# This script helps upload a P12/PFX certificate to AWS Secrets Manager for production deployment

set -euo pipefail

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored messages
print_info() {
    echo -e "${BLUE}ℹ️  $1${NC}"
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

# Function to validate certificate
validate_certificate() {
    local cert_file=$1
    local password=$2
    
    print_info "Validating certificate..."
    
    # Check if file exists
    if [ ! -f "$cert_file" ]; then
        print_error "Certificate file not found: $cert_file"
        return 1
    fi
    
    # Try to read certificate with openssl
    if ! CERT_PASSIN="$password" openssl pkcs12 -in "$cert_file" -passin env:CERT_PASSIN -noout 2>/dev/null; then
        print_error "Failed to read certificate. Check if password is correct."
        return 1
    fi
    
    print_success "Certificate is valid"
    
    # Display certificate info
    print_info "Certificate information:"
    CERT_PASSIN="$password" openssl pkcs12 -in "$cert_file" -passin env:CERT_PASSIN -nokeys -clcerts 2>/dev/null | \
        openssl x509 -noout -subject -issuer -dates 2>/dev/null || true
    
    return 0
}

# Function to display usage
usage() {
    cat << EOF
Usage: $0 [OPTIONS]

Upload a P12/PFX certificate to AWS Secrets Manager for digital signature

OPTIONS:
    -f, --file <path>         Path to the P12/PFX certificate file (required)
    -p, --password <pass>     Certificate password (required)
    -e, --environment <env>   Environment: hml or prd (required)
    -r, --region <region>     AWS region (default: us-east-1)
    --project <name>          Project name (default: docera)
    --platform-name <name>    Platform name for signature (default: Doc Era)
    --platform-email <email>  Platform contact email (default: contato@docera.com.br)
    -h, --help                Display this help message

EXAMPLES:
    # Upload certificate for homologation
    $0 -f ./certificate.p12 -p "mypassword" -e hml

    # Upload with custom platform info
    $0 -f ./cert.p12 -p "pass123" -e prd \\
       --platform-name "My Company" \\
       --platform-email "docs@company.com"

NOTES:
    - Requires AWS CLI configured with appropriate credentials
    - Certificate password will be stored encrypted in Secrets Manager
    - After upload, force a new deployment of the ECS service for changes to take effect

EOF
}

# Parse command line arguments
CERT_FILE=""
CERT_PASSWORD=""
ENVIRONMENT=""
AWS_REGION="us-east-1"
PROJECT_NAME="docera"
PLATFORM_NAME="DocEra"
PLATFORM_EMAIL="contato@docera.com.br"

while [[ $# -gt 0 ]]; do
    case "$1" in
        -f|--file)
            CERT_FILE="${2:-}"
            shift 2
            ;;
        -p|--password)
            CERT_PASSWORD="${2:-}"
            shift 2
            ;;
        -e|--environment)
            ENVIRONMENT="${2:-}"
            shift 2
            ;;
        -r|--region)
            AWS_REGION="${2:-}"
            shift 2
            ;;
        --project)
            PROJECT_NAME="${2:-}"
            shift 2
            ;;
        --platform-name)
            PLATFORM_NAME="${2:-}"
            shift 2
            ;;
        --platform-email)
            PLATFORM_EMAIL="${2:-}"
            shift 2
            ;;
        -h|--help)
            usage
            exit 0
            ;;
        *)
            print_error "Unknown option: $1"
            usage
            exit 1
            ;;
    esac
done

# Validate required arguments
if [ -z "$CERT_FILE" ] || [ -z "$CERT_PASSWORD" ] || [ -z "$ENVIRONMENT" ]; then
    print_error "Missing required arguments"
    usage
    exit 1
fi

# Validate environment
if [ "$ENVIRONMENT" != "hml" ] && [ "$ENVIRONMENT" != "prd" ]; then
    print_error "Environment must be 'hml' or 'prd'"
    exit 1
fi

# Display configuration
echo ""
print_info "=== Certificate Upload Configuration ==="
echo "  Certificate file:  $CERT_FILE"
echo "  Environment:       $ENVIRONMENT"
echo "  AWS Region:        $AWS_REGION"
echo "  Project:           $PROJECT_NAME"
echo "  Platform Name:     $PLATFORM_NAME"
echo "  Platform Email:    $PLATFORM_EMAIL"
echo ""

# Validate certificate before upload
if ! validate_certificate "$CERT_FILE" "$CERT_PASSWORD"; then
    print_error "Certificate validation failed. Aborting."
    exit 1
fi

echo ""
print_warning "This will update the certificate in AWS Secrets Manager for $ENVIRONMENT"
read -p "Continue? (y/N) " -n 1 -r
echo
if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    print_info "Aborted by user"
    exit 0
fi

# Convert certificate to base64
print_info "Encoding certificate to base64..."
CERT_BASE64=$(base64 < "$CERT_FILE" | tr -d '\n')
print_success "Certificate encoded successfully"

# Prepare secret name
SECRET_NAME="${PROJECT_NAME}-${ENVIRONMENT}-api-secrets"
print_info "Secret name: $SECRET_NAME"

# Check if AWS CLI is installed
if ! command -v aws &> /dev/null; then
    print_error "AWS CLI is not installed. Please install it first."
    exit 1
fi

# Get current secret value
print_info "Retrieving current secret value..."
if ! CURRENT_SECRET=$(aws secretsmanager get-secret-value \
    --secret-id "$SECRET_NAME" \
    --region "$AWS_REGION" \
    --query SecretString \
    --output text 2>/dev/null); then
    print_error "Failed to retrieve secret. Make sure the secret exists and you have permissions."
    exit 1
fi

# Update secret with certificate data
print_info "Updating secret with certificate..."
UPDATED_SECRET=$(echo "$CURRENT_SECRET" | jq \
    --arg cert "$CERT_BASE64" \
    --arg pass "$CERT_PASSWORD" \
    --arg name "$PLATFORM_NAME" \
    --arg email "$PLATFORM_EMAIL" \
    '. + {
        PDF_SIGNATURE_CERTIFICATE_BASE64: $cert,
        PDF_SIGNATURE_CERTIFICATE_PASSWORD: $pass,
        PLATFORM_NAME: $name,
        PLATFORM_CONTACT_EMAIL: $email
    }')

# Upload updated secret
if aws secretsmanager put-secret-value \
    --secret-id "$SECRET_NAME" \
    --region "$AWS_REGION" \
    --secret-string "$UPDATED_SECRET" > /dev/null 2>&1; then
    print_success "Certificate uploaded successfully to AWS Secrets Manager!"
else
    print_error "Failed to upload certificate to Secrets Manager"
    exit 1
fi

# Display next steps
echo ""
print_success "=== Upload Complete ==="
echo ""
print_info "Next steps:"
echo "  1. Verify the secret in AWS Console:"
echo "     https://console.aws.amazon.com/secretsmanager/home?region=${AWS_REGION}#!/secret?name=${SECRET_NAME}"
echo ""
echo "  2. Force new deployment of ECS service:"
echo "     aws ecs update-service \\"
echo "       --cluster ${PROJECT_NAME}-${ENVIRONMENT}-cluster \\"
echo "       --service ${PROJECT_NAME}-${ENVIRONMENT}-api \\"
echo "       --force-new-deployment \\"
echo "       --region ${AWS_REGION}"
echo ""
echo "  3. Monitor the deployment:"
echo "     aws ecs describe-services \\"
echo "       --cluster ${PROJECT_NAME}-${ENVIRONMENT}-cluster \\"
echo "       --services ${PROJECT_NAME}-${ENVIRONMENT}-api \\"
echo "       --region ${AWS_REGION}"
echo ""
echo "  4. Check logs for certificate loading:"
echo "     aws logs tail /ecs/${PROJECT_NAME}-${ENVIRONMENT}/api --follow --region ${AWS_REGION}"
echo ""
print_warning "Remember to rotate the certificate before it expires!"

