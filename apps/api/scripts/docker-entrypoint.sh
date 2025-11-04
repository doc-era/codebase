#!/bin/bash
set -e

# Docker Entrypoint for API
# This script prepares the container environment before starting the Node.js application

echo "🚀 Starting DocEra API..."

# Optional: Write base64 certificate to file if needed
# (Currently the service reads directly from env var, but this provides flexibility)
if [ -n "$PDF_SIGNATURE_CERTIFICATE_BASE64" ]; then
  echo "📜 Platform certificate detected (via base64 env var)"
  
  # Optionally write to file for debugging or compatibility
  # The service can read directly from base64, so this is optional
  if [ "$WRITE_CERT_TO_FILE" = "true" ]; then
    CERT_PATH="/tmp/platform-certificate.p12"
    echo "$PDF_SIGNATURE_CERTIFICATE_BASE64" | base64 -d > "$CERT_PATH"
    chmod 600 "$CERT_PATH"
    export PDF_SIGNATURE_CERTIFICATE_PATH="$CERT_PATH"
    echo "✅ Certificate written to $CERT_PATH"
  else
    echo "✅ Certificate will be read directly from environment variable"
  fi
elif [ -n "$PDF_SIGNATURE_CERTIFICATE_PATH" ]; then
  echo "📜 Platform certificate detected (via file path: $PDF_SIGNATURE_CERTIFICATE_PATH)"
else
  echo "⚠️  No platform certificate configured"
  echo "   Set PDF_SIGNATURE_CERTIFICATE_BASE64 or PDF_SIGNATURE_CERTIFICATE_PATH"
fi

# Display environment info
echo "📦 Environment: ${NODE_ENV:-development}"
echo "🔌 Port: ${PORT:-3000}"

# Execute the main application
echo "▶️  Starting application..."
exec node apps/api/dist/src/main.js

