import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { CsrfGuard, SKIP_CSRF_KEY } from './csrf.guard';
import { LoginController as UserLoginController } from '../../modules/users/modules/auth/controllers/login.controller';
import { LogoutController as UserLogoutController } from '../../modules/users/modules/auth/controllers/logout.controller';
import { LoginController as AdminLoginController } from '../../modules/admin/modules/auth/controllers/login.controller';
import { LogoutController as AdminLogoutController } from '../../modules/admin/modules/auth/controllers/logout.controller';

const CSRF = 'a'.repeat(64);

type FakeRequest = {
  method?: string;
  url?: string;
  cookies?: Record<string, string>;
  headers?: Record<string, string>;
};

function contextFor(
  { method = 'POST', cookies = {}, headers = {}, url = '/x' }: FakeRequest,
  type = 'http',
): ExecutionContext {
  const req = { method, cookies, headers, url, originalUrl: url };
  return {
    getType: () => type,
    getHandler: () => function handler() {},
    getClass: () => class Fake {},
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
}

describe('CsrfGuard', () => {
  let reflector: Reflector;
  let guard: CsrfGuard;

  beforeEach(() => {
    reflector = new Reflector();
    guard = new CsrfGuard(reflector);
  });

  const userSession = { de_at: 'jwt', de_csrf: CSRF };

  it('accepts a cookie-authenticated write with a matching header', () => {
    expect(
      guard.canActivate(
        contextFor({ cookies: userSession, headers: { 'x-csrf-token': CSRF } }),
      ),
    ).toBe(true);
  });

  it('accepts the admin session cookie with a matching header', () => {
    expect(
      guard.canActivate(
        contextFor({
          method: 'PATCH',
          cookies: { de_admin_at: 'jwt', de_csrf: CSRF },
          headers: { 'x-csrf-token': CSRF },
        }),
      ),
    ).toBe(true);
  });

  it.each(['POST', 'PUT', 'PATCH', 'DELETE'])(
    'rejects a cookie-authenticated %s without the header',
    (method) => {
      expect(() =>
        guard.canActivate(contextFor({ method, cookies: userSession })),
      ).toThrow(ForbiddenException);
    },
  );

  it('rejects a header that does not match the cookie', () => {
    expect(() =>
      guard.canActivate(
        contextFor({
          cookies: userSession,
          headers: { 'x-csrf-token': 'b'.repeat(64) },
        }),
      ),
    ).toThrow(ForbiddenException);
    expect(() =>
      guard.canActivate(
        contextFor({ cookies: userSession, headers: { 'x-csrf-token': 'a' } }),
      ),
    ).toThrow(ForbiddenException);
  });

  it('rejects a session cookie without a CSRF cookie, even with a header', () => {
    expect(() =>
      guard.canActivate(
        contextFor({
          cookies: { de_at: 'jwt' },
          headers: { 'x-csrf-token': CSRF },
        }),
      ),
    ).toThrow(ForbiddenException);
  });

  it.each(['GET', 'HEAD', 'OPTIONS'])('lets safe %s requests through', (m) => {
    expect(
      guard.canActivate(contextFor({ method: m, cookies: userSession })),
    ).toBe(true);
  });

  it('skips requests authenticated by a bearer token', () => {
    expect(
      guard.canActivate(
        contextFor({
          cookies: userSession,
          headers: { authorization: 'Bearer some.jwt.token' },
        }),
      ),
    ).toBe(true);
  });

  it('does not treat a non-bearer Authorization header as a bypass', () => {
    expect(() =>
      guard.canActivate(
        contextFor({
          cookies: userSession,
          headers: { authorization: 'Basic abc' },
        }),
      ),
    ).toThrow(ForbiddenException);
  });

  it('skips requests without a session cookie (public links, webhooks, cron)', () => {
    expect(guard.canActivate(contextFor({}))).toBe(true);
    expect(guard.canActivate(contextFor({ cookies: { de_csrf: CSRF } }))).toBe(
      true,
    );
  });

  it('skips routes marked with @SkipCsrf()', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(true);
    expect(guard.canActivate(contextFor({ cookies: userSession }))).toBe(true);
  });

  it('ignores non-HTTP contexts', () => {
    expect(guard.canActivate(contextFor({ cookies: userSession }, 'rpc'))).toBe(
      true,
    );
  });

  it('is skipped on login and logout routes', () => {
    for (const controller of [
      UserLoginController,
      AdminLoginController,
      UserLogoutController,
      AdminLogoutController,
    ]) {
      const handler = Object.getOwnPropertyNames(controller.prototype).find(
        (name) => name === 'login' || name === 'logout',
      )!;
      expect(reflector.get(SKIP_CSRF_KEY, controller.prototype[handler])).toBe(
        true,
      );
    }
  });

  describe('portal session', () => {
    const PORTAL_CSRF = 'b'.repeat(64);
    const portal = { de_portal_at: 'jwt', de_portal_csrf: PORTAL_CSRF };
    const both = { ...portal, de_at: 'garbage', de_csrf: CSRF };
    const url = '/portal/documents/x/share';

    it('rejects a portal write without the header', () => {
      expect(() =>
        guard.canActivate(contextFor({ cookies: portal, url })),
      ).toThrow(ForbiddenException);
    });

    it('accepts a portal write with the matching portal csrf cookie', () => {
      expect(
        guard.canActivate(
          contextFor({
            cookies: portal,
            url,
            headers: { 'x-csrf-token': PORTAL_CSRF },
          }),
        ),
      ).toBe(true);
    });

    it('both cookies: header = de_csrf on a portal route is rejected', () => {
      expect(() =>
        guard.canActivate(
          contextFor({ cookies: both, url, headers: { 'x-csrf-token': CSRF } }),
        ),
      ).toThrow(ForbiddenException);
    });

    it('both cookies: header = de_portal_csrf on a portal route passes', () => {
      expect(
        guard.canActivate(
          contextFor({
            cookies: both,
            url,
            headers: { 'x-csrf-token': PORTAL_CSRF },
          }),
        ),
      ).toBe(true);
    });

    it('header = de_portal_csrf on a member route with de_at is rejected', () => {
      expect(() =>
        guard.canActivate(
          contextFor({
            cookies: both,
            url: '/organizations/o/documents',
            headers: { 'x-csrf-token': PORTAL_CSRF },
          }),
        ),
      ).toThrow(ForbiddenException);
    });

    it('strips ROUTE_PREFIX when detecting portal routes', () => {
      process.env.ROUTE_PREFIX = 'api';
      try {
        expect(() =>
          guard.canActivate(
            contextFor({
              cookies: both,
              url: '/api/portal/x?y=1',
              headers: { 'x-csrf-token': CSRF },
            }),
          ),
        ).toThrow(ForbiddenException);
      } finally {
        delete process.env.ROUTE_PREFIX;
      }
    });
  });
});
