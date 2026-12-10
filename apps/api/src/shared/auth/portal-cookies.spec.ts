import {
  PORTAL_AUTH_COOKIE,
  PORTAL_CSRF_COOKIE,
  clearPortalAuthCookies,
  hasAuthCookie,
  readPortalAuthCookie,
  setPortalAuthCookies,
} from './auth-cookies';

describe('portal cookies', () => {
  const original = process.env.COOKIE_DOMAIN;
  afterEach(() => {
    if (original === undefined) delete process.env.COOKIE_DOMAIN;
    else process.env.COOKIE_DOMAIN = original;
  });

  const fakeRes = () => ({ cookie: jest.fn(), clearCookie: jest.fn() }) as any;

  it('sets the cookies without domain even when COOKIE_DOMAIN is set', () => {
    process.env.COOKIE_DOMAIN = 'docera.example.com';
    const res = fakeRes();
    setPortalAuthCookies({ cookies: {} } as any, res, 'tok');

    const at = res.cookie.mock.calls.find(
      (c: any[]) => c[0] === PORTAL_AUTH_COOKIE,
    );
    const csrf = res.cookie.mock.calls.find(
      (c: any[]) => c[0] === PORTAL_CSRF_COOKIE,
    );
    expect(at[1]).toBe('tok');
    expect(at[2].httpOnly).toBe(true);
    expect(at[2].secure).toBe(true);
    expect(at[2].sameSite).toBe('lax');
    expect(at[2]).not.toHaveProperty('domain');
    expect(csrf[2].httpOnly).toBe(false);
    expect(csrf[2]).not.toHaveProperty('domain');
    expect(csrf[1]).toMatch(/^[0-9a-f]{64}$/);
  });

  it('clears both cookies without domain', () => {
    process.env.COOKIE_DOMAIN = 'docera.example.com';
    const res = fakeRes();
    clearPortalAuthCookies(res);
    expect(res.clearCookie).toHaveBeenCalledTimes(2);
    for (const call of res.clearCookie.mock.calls) {
      expect(call[1]).not.toHaveProperty('domain');
    }
  });

  it('reads the portal cookie and is ignored by hasAuthCookie', () => {
    const req = { cookies: { [PORTAL_AUTH_COOKIE]: 'tok' } } as any;
    expect(readPortalAuthCookie(req)).toBe('tok');
    expect(hasAuthCookie(req)).toBe(false);
  });
});
