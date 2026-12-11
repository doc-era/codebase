import type { NextConfig } from "next";
import path from "path";
import { withSentryConfig } from "@sentry/nextjs/config";
import createNextIntlPlugin from "next-intl/plugin";

// No locale routing: the request config reads the NEXT_LOCALE cookie.
const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  // Dev server: allow loading the app from the Mac's LAN name (phones on the same
  // Wi-Fi, for identity validation). Next blocks cross-origin dev requests otherwise.
  // (lowercased: Next compares hostnames in lowercase)
  allowedDevOrigins: process.env.DEV_HOST
    ? [process.env.DEV_HOST.toLowerCase()]
    : [],
  turbopack: {
    root: path.join(__dirname, "."),
  },
  webpack: (config, { isServer }) => {
    // Fixes for react-pdf and pdfjs-dist
    config.resolve.alias = {
      ...config.resolve.alias,
      canvas: false,
    };

    // Ignore canvas for client-side bundles
    if (!isServer) {
      config.externals = config.externals || [];
      if (Array.isArray(config.externals)) {
        config.externals.push("canvas");
      }
    }

    // The PDF.js worker (lib/pdf-worker.ts) must be emitted as a standalone
    // file served from our origin, not bundled as a module.
    const pdfWorker = /pdfjs-dist[\\/]build[\\/]pdf\.worker(\.min)?\.mjs$/;
    config.module.rules.push(
      {
        test: /\.mjs$/,
        include: /node_modules/,
        exclude: pdfWorker,
        type: "javascript/auto",
      },
      {
        test: pdfWorker,
        type: "asset/resource",
        generator: { filename: "static/media/[name].[contenthash][ext]" },
      }
    );

    return config;
  },
  images: {
    remotePatterns: [
      {
        protocol: "http",
        hostname: "localhost",
        port: "9000",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "www.docera.com.br",
        pathname: "/**",
      },
    ],
    formats: ["image/webp", "image/avif"],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
  },
  compress: true,
  poweredByHeader: false,
  generateEtags: true,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(self), microphone=(self), geolocation=()",
          },
        ],
      },
      {
        // Identity validation takes photos with the camera. Must come after the
        // catch-all rule above: for the same header key, the last match wins.
        source: "/biometric-verification/:path*",
        headers: [
          {
            key: "Permissions-Policy",
            value: "camera=(self), microphone=(), geolocation=()",
          },
        ],
      },
      {
        source: "/static/(.*)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      // Production only: there the chunk names carry a content hash. In dev they
      // don't (e.g. .../page.js), so "immutable" made browsers keep running stale
      // code after edits (seen on phones testing identity validation).
      ...(process.env.NODE_ENV === "production"
        ? [
            {
              source: "/_next/static/(.*)",
              headers: [
                {
                  key: "Cache-Control",
                  value: "public, max-age=31536000, immutable",
                },
              ],
            },
          ]
        : []),
      {
        source: "/favicon.ico",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400",
          },
        ],
      },
    ];
  },
};

export default withSentryConfig(withNextIntl(nextConfig), {
  org: "docera-r0",
  project: "docera-web",
  // Source maps upload only when SENTRY_AUTH_TOKEN is set (Vercel builds).
  authToken: process.env.SENTRY_AUTH_TOKEN,
  // Never serve client source maps publicly once they are uploaded.
  sourcemaps: { delete: true },
  widenClientFileUpload: true,
  silent: !process.env.CI,
});
