import { getCorsOrigin } from './get-cors-origin';

const HML = 'https://hml.docera.kairala.com.br';
const PREVIEW = 'https://codebase-*-kairala.vercel.app';

const allows = (origin: string) =>
  (getCorsOrigin(`${HML},${PREVIEW}`) as (string | RegExp)[]).some((rule) =>
    typeof rule === 'string' ? rule === origin : rule.test(origin),
  );

describe('getCorsOrigin', () => {
  it('allows the local web app (never *) when unset in development and test', () => {
    const local = ['http://localhost:3000', 'https://localhost:3000'];
    expect(getCorsOrigin(undefined, { nodeEnv: 'development' })).toEqual(local);
    expect(getCorsOrigin('  ', { nodeEnv: 'test' })).toEqual(local);
    expect(
      getCorsOrigin(undefined, {
        nodeEnv: 'development',
        frontendUrl: 'http://localhost:3000/',
      }),
    ).toEqual(local);
    expect(
      getCorsOrigin(undefined, {
        nodeEnv: 'development',
        frontendUrl: 'http://127.0.0.1:3000',
      }),
    ).toEqual(['http://127.0.0.1:3000', ...local]);
  });

  it('falls back to FRONTEND_URL when unset outside development', () => {
    expect(
      getCorsOrigin(undefined, {
        nodeEnv: 'production',
        frontendUrl: 'https://app.docera.com.br/',
      }),
    ).toEqual(['https://app.docera.com.br']);
  });

  it('denies cross-origin calls when nothing is configured outside development', () => {
    expect(getCorsOrigin(undefined, { nodeEnv: 'production' })).toBe(false);
    expect(getCorsOrigin('', {})).toBe(false);
    expect(
      getCorsOrigin(undefined, { nodeEnv: 'production', frontendUrl: 'nope' }),
    ).toBe(false);
  });

  it('prefers the explicit list over FRONTEND_URL', () => {
    expect(
      getCorsOrigin(HML, {
        nodeEnv: 'production',
        frontendUrl: 'https://other.example',
      }),
    ).toEqual([HML]);
  });

  it('ignores spaces and trailing commas', () => {
    expect(getCorsOrigin(` ${HML} , `)).toEqual([HML]);
  });

  it('allows the hml domain and preview links', () => {
    expect(allows(HML)).toBe(true);
    expect(allows('https://codebase-git-feat-x-kairala.vercel.app')).toBe(true);
  });

  it('rejects look-alike origins', () => {
    expect(allows(`${HML}.evil.com`)).toBe(false);
    expect(allows('https://codebase-a.evil.com-kairala.vercel.app')).toBe(
      false,
    );
    expect(allows('https://codebase-abc-kairala.vercel.app.evil.com')).toBe(
      false,
    );
  });
});
