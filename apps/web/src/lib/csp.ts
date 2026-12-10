/**
 * Content-Security-Policy for the web app. Built per request in middleware
 * because the API origin comes from NEXT_PUBLIC_API_URL, which is injected at
 * runtime (one Docker image serves every environment).
 *
 * Two script policies:
 * - App routes (STRICT_CSP_PREFIXES: dashboard, admin, auth, invitations and the
 *   public signing/download/biometric flows) get a per-request nonce with
 *   'strict-dynamic' and no 'unsafe-inline'. Next reads the nonce from the
 *   request's CSP header (set in middleware) and stamps it on its bootstrap and
 *   RSC payload scripts and on every next/script (PublicEnvScript, GTM, GA).
 *   Scripts those load (Stripe.js, gtm.js, HubSpot) inherit trust through
 *   'strict-dynamic'; the host allowlist is only a fallback for browsers
 *   without CSP3 (which otherwise ignore it).
 * - Marketing and other public pages keep 'unsafe-inline' + host allowlist.
 *
 * Known gaps (kept deliberately, see PR):
 * - style-src needs 'unsafe-inline' on every route (React style props,
 *   Radix/framer-motion inline styles, next/font).
 * - On app routes, GTM "Custom HTML" tags only run if the container copies the
 *   nonce onto them (see PR); built-in GA4 tags are unaffected.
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

/** Sentry event ingest (errors, traces, Session Replay); see instrumentation-client.ts. */
const SENTRY = {
  connect: ["https://*.ingest.sentry.io", "https://*.ingest.us.sentry.io"],
};

/** Presigned S3 URLs (PDF previews fetched by PDF.js, media playback). */
const STORAGE = ["https://*.amazonaws.com"];

/** Route prefixes that get the strict, nonce-based script policy. */
export const STRICT_CSP_PREFIXES = [
  "/dashboard",
  "/admin",
  "/auth",
  "/invitations",
  "/sign",
  "/download",
  "/biometric-verification",
] as const;

export function usesStrictCsp(pathname: string): boolean {
  return STRICT_CSP_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

/** 128 random bits, base64 (Web Crypto, so it works in any runtime). */
export function generateNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes));
}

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
  /** Per-request nonce: switches script-src to the strict policy. */
  nonce?: string;
};

export function buildContentSecurityPolicy({
  apiUrl,
  extraOrigins,
  isDev,
  nonce,
}: CspOptions): string {
  const apiOrigin = originOf(apiUrl);
  const extra = splitList(extraOrigins);
  // Local stack: API, MinIO and HMR live on other ports/hosts (DEV_HOST).
  const dev = isDev ? ["http:", "https:", "ws:", "wss:"] : [];

  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": [
      "'self'",
      ...(nonce
        ? [`'nonce-${nonce}'`, "'strict-dynamic'"]
        : ["'unsafe-inline'"]),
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
      ...SENTRY.connect,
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
