import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CronAuthGuard, secretsMatch } from './cron-auth.guard';

const contextWith = (headers: Record<string, unknown>) =>
  ({
    switchToHttp: () => ({ getRequest: () => ({ headers }) }),
  }) as unknown as ExecutionContext;

const guardWith = (secret: string | undefined) =>
  new CronAuthGuard({ get: () => secret } as unknown as ConfigService);

describe('CronAuthGuard', () => {
  it('accepts the configured secret', () => {
    expect(
      guardWith('s3cret-value').canActivate(
        contextWith({ 'x-cron-secret': 's3cret-value' }),
      ),
    ).toBe(true);
  });

  it.each([
    ['missing header', undefined],
    ['empty header', ''],
    ['wrong value', 's3cret-valuX'],
    ['shorter value', 's3cret'],
    ['longer value', 's3cret-value-and-more'],
    ['array header', ['s3cret-value']],
  ])('rejects a %s', (_label, header) => {
    expect(() =>
      guardWith('s3cret-value').canActivate(
        contextWith({ 'x-cron-secret': header }),
      ),
    ).toThrow(UnauthorizedException);
  });

  it('rejects everything when no secret is configured', () => {
    expect(() =>
      guardWith(undefined).canActivate(contextWith({ 'x-cron-secret': '' })),
    ).toThrow('Cron secret key not configured');
  });

  it('secretsMatch only matches identical strings', () => {
    expect(secretsMatch('abc', 'abc')).toBe(true);
    expect(secretsMatch('abc', 'abd')).toBe(false);
    expect(secretsMatch('ab', 'abc')).toBe(false);
    expect(secretsMatch('ção', 'cao_')).toBe(false);
    expect(secretsMatch(undefined, 'abc')).toBe(false);
  });
});
