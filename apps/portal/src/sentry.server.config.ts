// Sentry for the server runtime, loaded by instrumentation.ts. Disabled
// without NEXT_PUBLIC_SENTRY_DSN.
import * as Sentry from "@sentry/nextjs";

const environment =
  process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT ?? process.env.NODE_ENV;

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  enabled: Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN),
  environment,
  // Every trace locally so a test request is always visible; 10% elsewhere.
  tracesSampleRate: environment === "development" ? 1.0 : 0.1,
  // Cookies hold session tokens and bodies carry document data: keep both out.
  dataCollection: {
    cookies: false,
    httpBodies: [],
  },
});
