const DEFAULT_TEMPLATE = 'https://{slug}.{domain}';

/**
 * Address of an organization's client portal: `https://<slug>.<PORTAL_BASE_DOMAIN>`
 * (pattern overridable with PORTAL_URL_TEMPLATE, placeholders `{slug}` and
 * `{domain}`), followed by `path`.
 */
export function buildPortalUrl(slug: string, path = '/'): string {
  const domain = process.env.PORTAL_BASE_DOMAIN;
  if (!domain) {
    throw new Error('PORTAL_BASE_DOMAIN is not configured');
  }
  const template = process.env.PORTAL_URL_TEMPLATE || DEFAULT_TEMPLATE;
  const base = template
    .replace(/\{slug\}/g, slug)
    .replace(/\{domain\}/g, domain)
    .replace(/\/+$/, '');
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}
