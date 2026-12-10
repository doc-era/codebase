import type { NextConfig } from "next";
import path from "path";
import { withSentryConfig } from "@sentry/nextjs/config";

const nextConfig: NextConfig = {
  turbopack: { root: path.join(__dirname, ".") },
  // Slugs are subdomains (<slug>.portal.localhost), which Next blocks in dev
  // as cross-origin unless allowed.
  allowedDevOrigins: process.env.PORTAL_BASE_DOMAIN
    ? [`*.${process.env.PORTAL_BASE_DOMAIN.toLowerCase()}`]
    : [],
  compress: true,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default withSentryConfig(nextConfig, {
  org: "docera-r0",
  project: "docera-portal",
  // Source maps upload only when SENTRY_AUTH_TOKEN is set (Vercel builds).
  authToken: process.env.SENTRY_AUTH_TOKEN,
  // Never serve client source maps publicly once they are uploaded.
  sourcemaps: { delete: true },
  widenClientFileUpload: true,
  silent: !process.env.CI,
});
