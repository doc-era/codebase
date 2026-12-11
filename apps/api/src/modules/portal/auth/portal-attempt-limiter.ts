import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../../shared/i18n/app.exception';
import { normalizeTaxId } from '../../../shared/utils/tax-id';

export const PORTAL_DOCUMENT_ATTEMPT_LIMIT = 5;
export const PORTAL_DOCUMENT_ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
export const PORTAL_TOO_MANY_ATTEMPTS_CODE =
  'errors.portal.auth.tooManyAttempts';

type Bucket = { count: number; resetAt: number };

/** Key of the per-(organization, CPF/CNPJ) bucket. */
export const portalDocumentKey = (
  scope: 'login' | 'forgot',
  organizationId: string,
  document: string,
): string =>
  `portal:${scope}:${organizationId}:${normalizeTaxId(document) || document}`;

/**
 * Rate limit per (organization, CPF/CNPJ), on top of the per-IP throttler:
 * 5 hits per 15-minute window, whatever address they come from. Fixed window,
 * in memory (per API instance, like the throttler's default storage).
 */
@Injectable()
export class PortalAttemptLimiter {
  private readonly buckets = new Map<string, Bucket>();
  private readonly limit = PORTAL_DOCUMENT_ATTEMPT_LIMIT;
  private readonly windowMs = PORTAL_DOCUMENT_ATTEMPT_WINDOW_MS;

  /** 429 when the key already used up its window. */
  assertAllowed(key: string): void {
    const bucket = this.current(key);
    if (bucket && bucket.count >= this.limit) {
      throw new AppException(
        HttpStatus.TOO_MANY_REQUESTS,
        PORTAL_TOO_MANY_ATTEMPTS_CODE,
      );
    }
  }

  /** Counts one hit for the key. */
  hit(key: string): void {
    const now = Date.now();
    const bucket = this.current(key, now);
    if (bucket) bucket.count += 1;
    else this.buckets.set(key, { count: 1, resetAt: now + this.windowMs });
    if (this.buckets.size > 10_000) this.prune(now);
  }

  /** assertAllowed + hit. */
  consume(key: string): void {
    this.assertAllowed(key);
    this.hit(key);
  }

  private current(key: string, now = Date.now()): Bucket | undefined {
    const bucket = this.buckets.get(key);
    if (bucket && bucket.resetAt <= now) {
      this.buckets.delete(key);
      return undefined;
    }
    return bucket;
  }

  private prune(now: number): void {
    for (const [key, bucket] of this.buckets) {
      if (bucket.resetAt <= now) this.buckets.delete(key);
    }
  }
}
