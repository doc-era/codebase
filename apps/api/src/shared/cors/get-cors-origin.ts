const toRule = (entry: string): string | RegExp => {
  if (!entry.includes('*')) return entry;

  // `*` stands for one hostname label fragment, so it never matches a dot
  const pattern = entry
    .split('*')
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('[a-z0-9-]+');

  return new RegExp(`^${pattern}$`);
};

const toOrigin = (url: string | undefined): string | null => {
  if (!url) return null;
  try {
    return new URL(url.trim()).origin;
  } catch {
    return null;
  }
};

/** Environments where an unset allow-list falls back to the local web app. */
const LOCAL_DEFAULT_ENVS = ['development', 'test'];

/** The web app in local dev (`pnpm dev` and Docker with HTTPS). */
const LOCAL_WEB_ORIGINS = ['http://localhost:3000', 'https://localhost:3000'];

type CorsDefaults = {
  nodeEnv?: string;
  frontendUrl?: string;
};

/**
 * Builds the `origin` option for CORS from CORS_ALLOWED_ORIGINS.
 *
 * When the list is empty: development/test allow the local web app plus
 * FRONTEND_URL; every other environment allows only FRONTEND_URL, or no
 * cross-origin caller at all when that is unset too. Never `*`: the session
 * lives in cookies (credentials: true), and browsers refuse a wildcard there.
 */
export const getCorsOrigin = (
  raw: string | undefined,
  { nodeEnv, frontendUrl }: CorsDefaults = {},
): false | (string | RegExp)[] => {
  const entries = (raw ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);

  if (entries.length) return entries.map(toRule);

  const frontendOrigin = toOrigin(frontendUrl);

  if (nodeEnv && LOCAL_DEFAULT_ENVS.includes(nodeEnv)) {
    return [
      ...new Set([
        ...(frontendOrigin ? [frontendOrigin] : []),
        ...LOCAL_WEB_ORIGINS,
      ]),
    ];
  }

  return frontendOrigin ? [frontendOrigin] : false;
};
