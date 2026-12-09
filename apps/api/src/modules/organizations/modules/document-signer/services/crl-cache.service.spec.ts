import { stubConfig } from '../../../../../../tests/fixtures/signing';
import { CrlCacheService } from './crl-cache.service';

describe('CrlCacheService', () => {
  const HOUR = 60 * 60 * 1000;
  const crl = Buffer.from('crl-bytes');
  const url = (i: number) => `http://crl.example.test/${i}.crl`;

  const build = (enabled: unknown = 'true') =>
    new CrlCacheService(stubConfig({ CRL_CACHE_ENABLED: enabled }));

  it('returns a cached CRL until its nextUpdate', async () => {
    const cache = build();
    await cache.cacheCrl(url(1), crl, new Date(), new Date(Date.now() + HOUR));

    await expect(cache.getCachedCrl(url(1))).resolves.toMatchObject({
      crlData: crl,
    });
    await expect(cache.getCachedCrl(url(2))).resolves.toBeNull();
  });

  it('drops an entry once nextUpdate has passed', async () => {
    const cache = build();
    await cache.cacheCrl(url(1), crl, new Date(), new Date(Date.now() - 1));

    await expect(cache.getCachedCrl(url(1))).resolves.toBeNull();
    expect(cache.getCacheStats().size).toBe(0);
  });

  it('evicts the oldest entry when full (100 CRLs)', async () => {
    const cache = build();
    for (let i = 0; i <= 100; i++) {
      await cache.cacheCrl(
        url(i),
        crl,
        new Date(),
        new Date(Date.now() + HOUR),
      );
    }

    expect(cache.getCacheStats().size).toBe(100);
    await expect(cache.getCachedCrl(url(0))).resolves.toBeNull();
    await expect(cache.getCachedCrl(url(100))).resolves.not.toBeNull();
  });

  it('removes only expired entries on cleanup', async () => {
    const cache = build();
    await cache.cacheCrl(url(1), crl, new Date(), new Date(Date.now() - 1));
    await cache.cacheCrl(url(2), crl, new Date(), new Date(Date.now() + HOUR));

    expect(cache.cleanupExpiredEntries()).toBe(1);
    expect(cache.getCacheStats().entries.map((e) => e.url)).toEqual([url(2)]);
  });

  it.each(['false', 'FALSE', false])(
    'is disabled when CRL_CACHE_ENABLED is %p',
    async (value) => {
      const cache = build(value);
      await cache.cacheCrl(
        url(1),
        crl,
        new Date(),
        new Date(Date.now() + HOUR),
      );

      await expect(cache.getCachedCrl(url(1))).resolves.toBeNull();
    },
  );
});
