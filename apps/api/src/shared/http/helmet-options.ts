import type { HelmetOptions } from 'helmet';

/**
 * Helmet settings for a JSON API.
 *
 * - CSP: responses are data, never pages, so nothing may load or frame them.
 *   Swagger UI needs inline scripts and styles, so CSP is left off when the
 *   docs are served (never in production by default).
 * - Cross-Origin-Resource-Policy: the web app lives on another origin
 *   (Vercel previews included), so files the API returns must stay loadable
 *   cross-origin; CORS still decides who can read responses.
 */
export const buildHelmetOptions = ({
  swaggerEnabled,
}: {
  swaggerEnabled: boolean;
}): HelmetOptions => ({
  contentSecurityPolicy: swaggerEnabled
    ? false
    : {
        useDefaults: false,
        directives: {
          defaultSrc: ["'none'"],
          frameAncestors: ["'none'"],
          baseUri: ["'none'"],
          formAction: ["'none'"],
        },
      },
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  crossOriginEmbedderPolicy: false,
});
