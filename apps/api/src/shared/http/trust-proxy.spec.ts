import { parseTrustProxy } from './trust-proxy';

describe('parseTrustProxy', () => {
  it('trusts one hop (the ALB) by default', () => {
    expect(parseTrustProxy(undefined)).toBe(1);
    expect(parseTrustProxy(' ')).toBe(1);
  });

  it('parses hop counts and booleans', () => {
    expect(parseTrustProxy('2')).toBe(2);
    expect(parseTrustProxy('0')).toBe(0);
    expect(parseTrustProxy('true')).toBe(true);
    expect(parseTrustProxy('false')).toBe(false);
  });

  it('passes presets and subnets through', () => {
    expect(parseTrustProxy('loopback')).toBe('loopback');
    expect(parseTrustProxy('10.0.0.0/8, 127.0.0.1')).toBe(
      '10.0.0.0/8, 127.0.0.1',
    );
  });
});
