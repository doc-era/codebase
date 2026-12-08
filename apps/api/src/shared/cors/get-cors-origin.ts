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

/** Environments where an unset allow-list still means "any origin". */
const OPEN_BY_DEFAULT_ENVS = ['development', 'test'];

type CorsDefaults = {
  nodeEnv?: string;
  frontendUrl?: string;
};

/**
 * Builds the `origin` option for CORS from CORS_ALLOWED_ORIGINS.
 *
 * When the list is empty: development/test allow any origin; every other
 * environment allows only FRONTEND_URL, or no cross-origin caller at all when
 * that is unset too. An unset variable must never open the API to `*`.
 */
export const getCorsOrigin = (
  raw: string | undefined,
  { nodeEnv, frontendUrl }: CorsDefaults = {},
): '*' | false | (string | RegExp)[] => {
  const entries = (raw ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);

  if (entries.length) return entries.map(toRule);

  if (nodeEnv && OPEN_BY_DEFAULT_ENVS.includes(nodeEnv)) return '*';

  const frontendOrigin = toOrigin(frontendUrl);
  return frontendOrigin ? [frontendOrigin] : false;
};
