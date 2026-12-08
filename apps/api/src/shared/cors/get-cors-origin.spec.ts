import { getCorsOrigin } from './get-cors-origin';

const HML = 'https://hml.docera.kairala.com.br';
const PREVIEW = 'https://codebase-*-kairala.vercel.app';

const allows = (origin: string) =>
  (getCorsOrigin(`${HML},${PREVIEW}`) as (string | RegExp)[]).some((rule) =>
    typeof rule === 'string' ? rule === origin : rule.test(origin),
  );

describe('getCorsOrigin', () => {
  it('allows any origin when unset or empty', () => {
    expect(getCorsOrigin(undefined)).toBe('*');
    expect(getCorsOrigin('  ')).toBe('*');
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
    expect(allows('https://codebase-a.evil.com-kairala.vercel.app')).toBe(false);
    expect(allows('https://codebase-abc-kairala.vercel.app.evil.com')).toBe(
      false,
    );
  });
});
