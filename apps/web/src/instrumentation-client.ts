// Browser Sentry SDK. The DSN is inlined at build time (Vercel builds each
// environment separately); without NEXT_PUBLIC_SENTRY_DSN it stays disabled.
import * as Sentry from "@sentry/nextjs";

const environment =
  process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT ?? process.env.NODE_ENV;

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  enabled: Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN),
  environment,
  // Every trace locally so a test navigation is always visible; 10% elsewhere.
  tracesSampleRate: environment === "development" ? 1.0 : 0.1,
  // Session Replay masks all text and blocks all media by default, which
  // keeps document contents and personal data out of recordings.
  integrations: [Sentry.replayIntegration()],
  replaysSessionSampleRate: 0.1,
  replaysOnErrorSampleRate: 1.0,
  dataCollection: {
    cookies: false,
    httpBodies: [],
  },
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
