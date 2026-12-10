// Sentry must initialise before any other module is required so its
// OpenTelemetry instrumentation can patch http, express, pg, amqplib, etc.
// main.ts imports this file first. Without SENTRY_DSN the SDK stays disabled
// (local runs, tests).
import 'dotenv/config';
import * as Sentry from '@sentry/nestjs';

const environment =
  process.env.SENTRY_ENVIRONMENT ?? process.env.NODE_ENV ?? 'development';

function tracesSampleRate(): number {
  const fromEnv = Number(process.env.SENTRY_TRACES_SAMPLE_RATE);
  if (process.env.SENTRY_TRACES_SAMPLE_RATE && !Number.isNaN(fromEnv)) {
    return fromEnv;
  }
  // Every trace locally so a test request is always visible; 10% elsewhere.
  return environment === 'development' ? 1.0 : 0.1;
}

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  enabled: Boolean(process.env.SENTRY_DSN),
  environment,
  release: process.env.SENTRY_RELEASE || undefined,
  tracesSampleRate: tracesSampleRate(),
  integrations: [
    // nestjs-pino logs at warn and above become Sentry Logs, linked to traces.
    Sentry.pinoIntegration({ log: { levels: ['warn', 'error', 'fatal'] } }),
  ],
  // Request bodies carry documents, CPFs and signature data, and cookies hold
  // session tokens: keep both out of Sentry.
  dataCollection: {
    cookies: false,
    httpBodies: [],
  },
});
