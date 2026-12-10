import {
  generateUniqueSlug,
  isValidSlug,
  RESERVED_SLUGS,
  slugify,
} from './slug';

describe('slug utils', () => {
  describe('slugify', () => {
    it('strips diacritics, lowercases and hyphenates', () => {
      expect(slugify('Contabilidade São João Ltda.')).toBe(
        'contabilidade-sao-joao-ltda',
      );
    });

    it('collapses separators and trims hyphens', () => {
      expect(slugify('  --A   &&  B--  ')).toBe('a-b');
    });

    it('appends -org when shorter than 3 chars', () => {
      expect(slugify('  A  ')).toBe('a-org');
      expect(slugify('')).toBe('org');
    });

    it('truncates to 40 chars without a trailing hyphen', () => {
      const slug = slugify(`${'a'.repeat(39)} bbbbbbbb`);
      expect(slug.length).toBeLessThanOrEqual(40);
      expect(slug.endsWith('-')).toBe(false);
      expect(isValidSlug(slug)).toBe(true);
    });
  });

  describe('isValidSlug', () => {
    it('rejects reserved names', () => {
      expect(isValidSlug('www')).toBe(false);
      for (const reserved of RESERVED_SLUGS) {
        expect(isValidSlug(reserved)).toBe(false);
      }
    });

    it('rejects uppercase, bad edges and bad lengths', () => {
      expect(isValidSlug('Firma')).toBe(false);
      expect(isValidSlug('-firma')).toBe(false);
      expect(isValidSlug('firma-')).toBe(false);
      expect(isValidSlug('ab')).toBe(false);
      expect(isValidSlug('a'.repeat(41))).toBe(false);
    });

    it('accepts valid slugs', () => {
      expect(isValidSlug('firma-a')).toBe(true);
      expect(isValidSlug('abc')).toBe(true);
      expect(isValidSlug('a'.repeat(40))).toBe(true);
    });
  });

  describe('generateUniqueSlug', () => {
    it('returns the base slug when free', async () => {
      await expect(
        generateUniqueSlug('Firma A', async () => false),
      ).resolves.toBe('firma-a');
    });

    it('appends a numeric suffix when taken', async () => {
      const taken = new Set(['firma-a']);
      await expect(
        generateUniqueSlug('Firma A', async (s) => taken.has(s)),
      ).resolves.toBe('firma-a-2');
      taken.add('firma-a-2');
      await expect(
        generateUniqueSlug('Firma A', async (s) => taken.has(s)),
      ).resolves.toBe('firma-a-3');
    });

    it('treats reserved names as taken', async () => {
      await expect(
        generateUniqueSlug('Admin', async () => false),
      ).resolves.toBe('admin-2');
    });

    it('keeps suffixed slugs within 40 chars', async () => {
      const name = 'a'.repeat(60);
      const base = slugify(name);
      const slug = await generateUniqueSlug(name, async (s) => s === base);
      expect(slug.length).toBeLessThanOrEqual(40);
      expect(slug.endsWith('-2')).toBe(true);
      expect(isValidSlug(slug)).toBe(true);
    });
  });
});
