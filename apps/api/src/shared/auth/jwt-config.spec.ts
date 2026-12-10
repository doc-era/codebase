import * as jwt from 'jsonwebtoken';
import {
  getJwtSecret,
  signAdminAccessToken,
  signPortalAccessToken,
  signUserAccessToken,
  verifyUserAccessToken,
} from './jwt-config';
import { JwtStrategy } from '../../modules/users/modules/auth/strategies/jwt.strategy';
import { AdminJwtStrategy } from '../../modules/admin/modules/auth/strategies/admin-jwt.strategy';

type Outcome = { kind: 'fail' | 'success' | 'error'; info?: unknown };

/** Runs a passport strategy against a bearer token without hitting the DB. */
const authenticate = (
  strategy: JwtStrategy | AdminJwtStrategy,
  token: string,
): Promise<Outcome> =>
  new Promise((resolve) => {
    const s = strategy as any;
    jest
      .spyOn(s, 'validate')
      .mockImplementation(async (payload: any) => ({ id: payload.sub }));
    s.fail = (info: unknown) => resolve({ kind: 'fail', info });
    s.success = (info: unknown) => resolve({ kind: 'success', info });
    s.error = (info: unknown) => resolve({ kind: 'error', info });
    s.authenticate({ headers: { authorization: `Bearer ${token}` } });
  });

describe('jwt-config', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  describe('getJwtSecret', () => {
    it('returns the configured key', () => {
      process.env.JWT_PRIVATE_KEY = 'configured-key';
      expect(getJwtSecret()).toBe('configured-key');
    });

    it.each(['production', 'development', undefined])(
      'throws when the key is missing and NODE_ENV=%s',
      (nodeEnv) => {
        delete process.env.JWT_PRIVATE_KEY;
        if (nodeEnv) process.env.NODE_ENV = nodeEnv;
        else delete process.env.NODE_ENV;

        expect(() => getJwtSecret()).toThrow(/JWT_PRIVATE_KEY is not set/);
      },
    );

    it('never falls back to the old "secret" default', () => {
      delete process.env.JWT_PRIVATE_KEY;
      process.env.NODE_ENV = 'test';
      expect(getJwtSecret()).not.toBe('secret');
    });
  });

  describe('audiences', () => {
    it('signs user and admin tokens with distinct audiences', () => {
      const user = jwt.decode(
        signUserAccessToken({ sub: 'u1', email: 'u@x.com' }),
      ) as jwt.JwtPayload;
      const admin = jwt.decode(
        signAdminAccessToken({ sub: 'a1', email: 'a@x.com' }),
      ) as jwt.JwtPayload;

      expect(user.aud).toBe('user');
      expect(admin.aud).toBe('admin');
      expect(admin.exp! - admin.iat!).toBe(24 * 60 * 60);
    });

    it('verifyUserAccessToken rejects admin and legacy tokens', () => {
      const admin = signAdminAccessToken({ sub: 'a1', email: 'a@x.com' });
      const legacy = jwt.sign({ sub: 'u1', email: 'u@x.com' }, getJwtSecret());

      expect(() => verifyUserAccessToken(admin)).toThrow(/audience/);
      expect(() => verifyUserAccessToken(legacy)).toThrow(/audience/);
    });

    it('JwtStrategy accepts user tokens and rejects admin tokens', async () => {
      const userToken = signUserAccessToken({ sub: 'u1', email: 'u@x.com' });
      const adminToken = signAdminAccessToken({ sub: 'a1', email: 'a@x.com' });

      await expect(
        authenticate(new JwtStrategy(), userToken),
      ).resolves.toMatchObject({ kind: 'success', info: { id: 'u1' } });
      await expect(
        authenticate(new JwtStrategy(), adminToken),
      ).resolves.toMatchObject({ kind: 'fail' });
    });

    it('AdminJwtStrategy accepts admin tokens and rejects user tokens', async () => {
      const userToken = signUserAccessToken({ sub: 'u1', email: 'u@x.com' });
      const adminToken = signAdminAccessToken({ sub: 'a1', email: 'a@x.com' });

      await expect(
        authenticate(new AdminJwtStrategy(), adminToken),
      ).resolves.toMatchObject({ kind: 'success', info: { id: 'a1' } });
      await expect(
        authenticate(new AdminJwtStrategy(), userToken),
      ).resolves.toMatchObject({ kind: 'fail' });
    });
  });

  describe('portal tokens', () => {
    it('are rejected by verifyUserAccessToken and the user strategy', async () => {
      const token = signPortalAccessToken({ sub: 'a', org: 'o', cust: 'c' });
      expect(() => verifyUserAccessToken(token)).toThrow();
      const outcome = await authenticate(new JwtStrategy(), token);
      expect(outcome.kind).toBe('fail');
    });

    it('carry the portal audience and claims', () => {
      const token = signPortalAccessToken({ sub: 'a', org: 'o', cust: 'c' });
      const payload = jwt.decode(token) as jwt.JwtPayload;
      expect(payload).toMatchObject({
        aud: 'portal',
        sub: 'a',
        org: 'o',
        cust: 'c',
      });
    });
  });
});
