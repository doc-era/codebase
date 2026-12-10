import { buildPortalUrl } from './portal-url';

describe('buildPortalUrl', () => {
  const original = { ...process.env };

  afterEach(() => {
    process.env = { ...original };
  });

  it('builds https://<slug>.<domain> by default', () => {
    process.env.PORTAL_BASE_DOMAIN = 'portal.docera.com.br';
    delete process.env.PORTAL_URL_TEMPLATE;
    expect(buildPortalUrl('acme')).toBe('https://acme.portal.docera.com.br/');
    expect(buildPortalUrl('acme', '/ativar?token=abc')).toBe(
      'https://acme.portal.docera.com.br/ativar?token=abc',
    );
  });

  it('adds a missing leading slash', () => {
    process.env.PORTAL_BASE_DOMAIN = 'portal.docera.com.br';
    delete process.env.PORTAL_URL_TEMPLATE;
    expect(buildPortalUrl('acme', 'login')).toBe(
      'https://acme.portal.docera.com.br/login',
    );
  });

  it('honours PORTAL_URL_TEMPLATE', () => {
    process.env.PORTAL_BASE_DOMAIN = 'portal.localhost:3100';
    process.env.PORTAL_URL_TEMPLATE = 'http://{slug}.{domain}';
    expect(buildPortalUrl('acme', '/x')).toBe(
      'http://acme.portal.localhost:3100/x',
    );
  });

  it('fails loudly when the domain is not configured', () => {
    delete process.env.PORTAL_BASE_DOMAIN;
    expect(() => buildPortalUrl('acme')).toThrow('PORTAL_BASE_DOMAIN');
  });
});
