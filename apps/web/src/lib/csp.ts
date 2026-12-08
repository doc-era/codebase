/**
 * Content-Security-Policy for the web app. Built per request in middleware
 * because the API origin comes from NEXT_PUBLIC_API_URL, which is injected at
 * runtime (one Docker image serves every environment).
 *
 * Known gaps (kept deliberately, see PR):
 * - script-src needs 'unsafe-inline': next-runtime-env's <PublicEnvScript>, the
 *   GTM/GA snippets and Next's own inline bootstrap scripts are inline. Moving
 *   to nonces would force every page to render dynamically.
 * - style-src needs 'unsafe-inline' (Next/Radix/framer-motion inline styles).
 * - GTM can load arbitrary tags: a new tag type may need its origin added here.
 * 'unsafe-eval' is only allowed in development (React Refresh).
 */

const STRIPE = {
  script: ["https://js.stripe.com", "https://*.js.stripe.com"],
  frame: ["https://js.stripe.com", "https://*.js.stripe.com", "https://hooks.stripe.com"],
  connect: ["https://api.stripe.com"],
};

const GOOGLE = {
  script: ["https://*.googletagmanager.com"],
  connect: [
    "https://*.google-analytics.com",
    "https://*.analytics.google.com",
    "https://*.googletagmanager.com",
  ],
  frame: ["https://*.googletagmanager.com"],
};

const HUBSPOT = {
  script: [
    "https://js.hsforms.net",
    "https://*.hsforms.net",
    "https://*.hs-scripts.com",
    "https://*.hscollectedforms.net",
    "https://*.hubspot.com",
  ],
  connect: ["https://*.hsforms.com", "https://*.hsforms.net", "https://*.hubspot.com"],
  frame: ["https://*.hsforms.net", "https://*.hsforms.com", "https://*.hubspot.com"],
  form: ["https://*.hsforms.com", "https://*.hubspot.com"],
};

/** Presigned S3 URLs (PDF previews fetched by PDF.js, media playback). */
const STORAGE = ["https://*.amazonaws.com"];

function originOf(url: string | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

function splitList(value: string | undefined): string[] {
  return value ? value.split(/[\s,]+/).filter(Boolean) : [];
}

export type CspOptions = {
  apiUrl?: string;
  /** Extra origins for connect/img/media (e.g. a non-AWS storage endpoint). */
  extraOrigins?: string;
  isDev: boolean;
};

export function buildContentSecurityPolicy({
  apiUrl,
  extraOrigins,
  isDev,
}: CspOptions): string {
  const apiOrigin = originOf(apiUrl);
  const extra = splitList(extraOrigins);
  // Local stack: API, MinIO and HMR live on other ports/hosts (DEV_HOST).
  const dev = isDev ? ["http:", "https:", "ws:", "wss:"] : [];

  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": [
      "'self'",
      "'unsafe-inline'",
      ...(isDev ? ["'unsafe-eval'"] : []),
      ...STRIPE.script,
      ...GOOGLE.script,
      ...HUBSPOT.script,
    ],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", "https:", ...dev],
    "font-src": ["'self'", "data:"],
    "connect-src": [
      "'self'",
      "blob:",
      "data:",
      ...(apiOrigin ? [apiOrigin] : []),
      ...STORAGE,
      ...STRIPE.connect,
      ...GOOGLE.connect,
      ...HUBSPOT.connect,
      ...extra,
      ...dev,
    ],
    "media-src": ["'self'", "blob:", "data:", ...STORAGE, ...extra, ...dev],
    // PDF.js runs in a same-origin worker (see lib/pdf-worker.ts).
    "worker-src": ["'self'", "blob:"],
    "frame-src": ["'self'", "blob:", ...STRIPE.frame, ...GOOGLE.frame, ...HUBSPOT.frame],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'", ...HUBSPOT.form],
    "frame-ancestors": ["'none'"],
    ...(isDev ? {} : { "upgrade-insecure-requests": [] }),
  };

  return Object.entries(directives)
    .map(([name, values]) => [name, ...new Set(values)].join(" "))
    .join("; ");
}
