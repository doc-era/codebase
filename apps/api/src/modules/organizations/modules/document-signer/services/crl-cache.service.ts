import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CrlCacheEntry } from '../types/revocation.types';
import { getConfigFlag } from '../../../../../shared/utils/config-flag';

/**
 * Service for caching CRLs to improve performance
 * CRLs can be large (1-10MB) and are valid for hours/days
 */
@Injectable()
export class CrlCacheService {
  private readonly logger = new Logger(CrlCacheService.name);
  private readonly cache = new Map<string, CrlCacheEntry>();
  private readonly maxCacheSize = 100; // Maximum number of CRLs to cache

  constructor(private readonly configService: ConfigService) {}

  /**
   * Get cached CRL if available and not expired
   *
   * @param url - CRL URL
   * @returns Cached CRL or null if not found/expired
   */
  public async getCachedCrl(url: string): Promise<CrlCacheEntry | null> {
    const cacheEnabled = getConfigFlag(
      this.configService,
      'CRL_CACHE_ENABLED',
      true,
    );

    if (!cacheEnabled) {
      return null;
    }

    const entry = this.cache.get(url);

    if (!entry) {
      this.logger.debug(`CRL cache miss for ${url}`);
      return null;
    }

    // Check if CRL has expired (past nextUpdate)
    const now = new Date();
    if (entry.nextUpdate && now > entry.nextUpdate) {
      this.logger.debug(`CRL cache expired for ${url}`);
      this.cache.delete(url);
      return null;
    }

    this.logger.debug(`CRL cache hit for ${url}`);
    return entry;
  }

  /**
   * Cache CRL data
   *
   * @param url - CRL URL
   * @param crlData - Raw CRL data
   * @param thisUpdate - CRL issue date
   * @param nextUpdate - CRL expiration date
   */
  public async cacheCrl(
    url: string,
    crlData: Buffer,
    thisUpdate: Date,
    nextUpdate: Date,
  ): Promise<void> {
    const cacheEnabled = getConfigFlag(
      this.configService,
      'CRL_CACHE_ENABLED',
      true,
    );

    if (!cacheEnabled) {
      return;
    }

    // Check cache size limit
    if (this.cache.size >= this.maxCacheSize) {
      // Remove oldest entry
      const firstKey = this.cache.keys().next().value;
      if (firstKey) {
        this.cache.delete(firstKey);
        this.logger.debug(`Removed oldest CRL from cache: ${firstKey}`);
      }
    }

    const entry: CrlCacheEntry = {
      crlData,
      thisUpdate,
      nextUpdate,
      cachedAt: new Date(),
    };

    this.cache.set(url, entry);

    this.logger.debug(
      `Cached CRL for ${url} (valid until ${nextUpdate.toISOString()})`,
    );
  }

  /**
   * Clear all cached CRLs
   */
  public clearCache(): void {
    this.cache.clear();
    this.logger.debug('CRL cache cleared');
  }

  /**
   * Get cache statistics
   */
  public getCacheStats(): {
    size: number;
    maxSize: number;
    entries: Array<{ url: string; cachedAt: Date; nextUpdate: Date }>;
  } {
    const entries: Array<{ url: string; cachedAt: Date; nextUpdate: Date }> =
      [];

    for (const [url, entry] of this.cache.entries()) {
      entries.push({
        url,
        cachedAt: entry.cachedAt,
        nextUpdate: entry.nextUpdate,
      });
    }

    return {
      size: this.cache.size,
      maxSize: this.maxCacheSize,
      entries,
    };
  }

  /**
   * Remove expired entries from cache
   * Should be called periodically (e.g., via cron job)
   */
  public cleanupExpiredEntries(): number {
    const now = new Date();
    let removed = 0;

    for (const [url, entry] of this.cache.entries()) {
      if (entry.nextUpdate && now > entry.nextUpdate) {
        this.cache.delete(url);
        removed++;
      }
    }

    if (removed > 0) {
      this.logger.debug(`Cleaned up ${removed} expired CRL(s) from cache`);
    }

    return removed;
  }
}
