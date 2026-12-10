/**
 * Organization slug of a portal address: `firma-a.portal.docera.com.br` with
 * base domain `portal.docera.com.br` gives `firma-a`. The port is ignored.
 * Returns null for the bare base domain, nested subdomains (`a.b.<base>`),
 * foreign hosts and slugs that are not a single DNS label.
 */
export function slugFromHost(host: string, baseDomain: string): string | null {
  const hostname = host.trim().toLowerCase().replace(/:\d+$/, "");
  const base = baseDomain.trim().toLowerCase().replace(/:\d+$/, "");
  if (!hostname || !base) return null;

  const suffix = `.${base}`;
  if (!hostname.endsWith(suffix)) return null;

  const slug = hostname.slice(0, -suffix.length);
  return /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(slug) ? slug : null;
}
