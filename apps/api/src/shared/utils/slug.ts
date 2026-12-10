/**
 * Organization slugs: the subdomain of an organization's client portal
 * (<slug>.<portal-domain>). 3-40 chars, lowercase letters, digits and inner
 * hyphens.
 */
export const SLUG_MAX_LENGTH = 40;
export const SLUG_MIN_LENGTH = 3;

const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/;

export const RESERVED_SLUGS: ReadonlySet<string> = new Set([
  'www',
  'api',
  'app',
  'admin',
  'portal',
  'hml',
  'dev',
  'staging',
  'static',
  'assets',
  'mail',
  'smtp',
  'status',
  'docs',
  'help',
  'suporte',
  'blog',
  'cdn',
]);

export function isValidSlug(slug: string): boolean {
  return SLUG_PATTERN.test(slug) && !RESERVED_SLUGS.has(slug);
}

export function slugify(name: string): string {
  let slug = name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SLUG_MAX_LENGTH)
    .replace(/-+$/g, '');

  if (slug.length < SLUG_MIN_LENGTH) {
    slug = slug ? `${slug}-org` : 'org';
  }
  return slug;
}

/**
 * Slug for `name` that is valid and not taken: `base`, then `base-2`,
 * `base-3`, ... (the base is trimmed so the suffix still fits in 40 chars).
 */
export async function generateUniqueSlug(
  name: string,
  exists: (slug: string) => Promise<boolean>,
): Promise<string> {
  const base = slugify(name);
  const isFree = async (slug: string) =>
    !RESERVED_SLUGS.has(slug) && !(await exists(slug));

  if (await isFree(base)) return base;

  for (let n = 2; ; n++) {
    const suffix = `-${n}`;
    const trimmed = base
      .slice(0, SLUG_MAX_LENGTH - suffix.length)
      .replace(/-+$/g, '');
    const candidate = `${trimmed}${suffix}`;
    if (await isFree(candidate)) return candidate;
  }
}
