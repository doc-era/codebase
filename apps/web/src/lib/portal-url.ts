import { env } from "next-runtime-env";

/**
 * Address of an organization's client portal, as the API builds it:
 * `https://<slug>.<NEXT_PUBLIC_PORTAL_BASE_DOMAIN>` (pattern overridable with
 * NEXT_PUBLIC_PORTAL_URL_TEMPLATE, placeholders `{slug}` and `{domain}`).
 * Returns null while the base domain isn't configured.
 */
export function buildPortalUrl(slug: string): string | null {
  const domain = env("NEXT_PUBLIC_PORTAL_BASE_DOMAIN");
  if (!domain) return null;
  const template = env("NEXT_PUBLIC_PORTAL_URL_TEMPLATE") || "https://{slug}.{domain}";
  return template.replace(/\{slug\}/g, slug).replace(/\{domain\}/g, domain).replace(/\/+$/, "");
}
