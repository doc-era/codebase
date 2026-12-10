import { Reflector } from '@nestjs/core';
import { signPortalAccessToken } from '../../shared/auth/jwt-config';
import {
  PORTAL_UPLOAD_URL_THROTTLE,
  portalSessionTracker,
} from './portal-throttle';
import { PortalRequestsController } from './requests/portal-requests.controller';

const reqWith = (cookie?: string) => ({
  ip: '10.0.0.9',
  ips: [],
  headers: {},
  cookies: cookie ? { de_portal_at: cookie } : {},
});

describe('portal session throttling', () => {
  it('keys on the portal account of a valid session cookie', () => {
    const token = signPortalAccessToken({
      sub: 'account-1',
      org: 'org-1',
      cust: 'cust-1',
    });
    expect(portalSessionTracker(reqWith(token))).toBe(
      'portal-account:account-1',
    );
  });

  it('falls back to the client address without a valid session', () => {
    expect(portalSessionTracker(reqWith())).toBe('10.0.0.9');
    expect(portalSessionTracker(reqWith('forged.token.value'))).toBe(
      '10.0.0.9',
    );
  });

  it('limits upload-url to 60 per minute per session', () => {
    expect(PORTAL_UPLOAD_URL_THROTTLE.default).toMatchObject({
      limit: 60,
      ttl: 60_000,
      getTracker: portalSessionTracker,
    });
    const reflector = new Reflector();
    const handler = PortalRequestsController.prototype.uploadUrl;
    expect(reflector.get('THROTTLER:LIMITdefault', handler)).toBe(60);
    expect(reflector.get('THROTTLER:TTLdefault', handler)).toBe(60_000);
    expect(reflector.get('THROTTLER:TRACKERdefault', handler)).toBe(
      portalSessionTracker,
    );
  });
});
