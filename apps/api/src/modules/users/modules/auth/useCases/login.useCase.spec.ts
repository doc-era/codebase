import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { LoginUseCase } from './login.useCase';
import { Sequelize } from 'sequelize-typescript';
import User from '../../../../../database/models/user.model';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { randomUUID } from 'node:crypto';
import * as bcrypt from 'bcrypt';
import * as jwt from 'jsonwebtoken';
import { createOrganizationPermissionSet } from '../../../../../../tests/factories/organizationPermissionSet.factory';
import { createOrganizationPermission } from '../../../../../../tests/factories/organizationPermission.factory';
import { appendPermissionToPermissionSet } from '../../../../../../tests/factories/organizationPermissionSetPermissions.factory';
import { appendMemberToPermissionSet } from '../../../../../../tests/factories/organizationMemberPermissionSet.factory';

describe('LoginUseCase', () => {
  let module: TestingModule;
  let loginUseCase: LoginUseCase;
  let sequelize: Sequelize;
  let userModel: typeof User;

  // Helper for unique emails
  const generateUniqueEmail = (prefix: string = 'test') =>
    `${prefix}-${randomUUID()}@example.com`;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [LoginUseCase],
    }).compile();

    loginUseCase = module.get<LoginUseCase>(LoginUseCase);
    sequelize = module.get<Sequelize>(Sequelize);
    userModel = sequelize.models.User as typeof User;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should authenticate user with valid credentials', async () => {
      const email = generateUniqueEmail('login');
      const password = 'password123';

      const user = await createUser({
        data: {
          email,
          password: await bcrypt.hash(password, 12),
          emailVerifiedAt: new Date(),
          isActive: true,
        },
      });

      const params = {
        email,
        password,
      };

      const result = await loginUseCase.execute(params);

      expect(result).toMatchObject({
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          isActive: true,
        },
        accessToken: expect.any(String),
        organizations: expect.any(Array),
      });
    });

    it('should return JWT token with correct payload', async () => {
      const email = generateUniqueEmail('jwt');
      const password = 'password123';

      const user = await createUser({
        data: {
          email,
          password: await bcrypt.hash(password, 12),
          emailVerifiedAt: new Date(),
          isActive: true,
        },
      });

      const params = {
        email,
        password,
      };

      const result = await loginUseCase.execute(params);

      // Verify JWT token
      const decoded = jwt.verify(
        result.accessToken,
        process.env.JWT_PRIVATE_KEY || 'secret',
      ) as any;
      expect(decoded.sub).toBe(user.id);
      expect(decoded.email).toBe(user.email);
      expect(decoded.iat).toBeDefined();
      expect(decoded.aud).toBe('user');
    });

    it('should return user organizations with permission sets', async () => {
      const email = generateUniqueEmail('organizations');
      const password = 'password123';

      const user = await createUser({
        data: {
          email,
          password: await bcrypt.hash(password, 12),
          emailVerifiedAt: new Date(),
          isActive: true,
        },
      });

      // Create organization
      const organization = await createOrganization({
        data: { name: 'Test Company' },
      });

      const permissionSet = await createOrganizationPermissionSet({
        organization,
      });

      const permission = await createOrganizationPermission({
        data: {
          name: `${randomUUID()}`,
          description: `${randomUUID()}`,
          resource: `${randomUUID()}`,
          action: `${randomUUID()}`,
        },
      });

      await appendPermissionToPermissionSet({
        permissionSet,
        permission,
      });

      // Create organization member
      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      await appendMemberToPermissionSet({
        member,
        permissionSet,
      });

      const params = {
        email,
        password,
      };

      const result = await loginUseCase.execute(params);

      expect(result.organizations).toHaveLength(1);
      expect(result.organizations[0]).toMatchObject({
        id: organization.id,
        name: organization.name,
        defaultLanguage: 'pt-BR',
        timezone: 'America/Sao_Paulo',
        joinedAt: expect.any(String),
        permissionSets: expect.arrayContaining([
          expect.objectContaining({
            id: permissionSet.id,
            name: permissionSet.name,
            permissions: expect.arrayContaining([permission.name]),
          }),
        ]),
      });
    });

    it('should update lastLoginAt timestamp', async () => {
      const email = generateUniqueEmail('timestamp');
      const password = 'password123';

      const user = await createUser({
        data: {
          email,
          password: await bcrypt.hash(password, 12),
          emailVerifiedAt: new Date(),
          isActive: true,
          lastLoginAt: null,
        },
      });

      const beforeLogin = new Date();

      const params = {
        email,
        password,
      };

      await loginUseCase.execute(params);
      const afterLogin = new Date();

      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.lastLoginAt).toBeDefined();
      expect(updatedUser?.lastLoginAt).toBeAfter(beforeLogin);
      expect(updatedUser?.lastLoginAt).toBeBefore(afterLogin);
    });

    it('should reset failed login attempts on success', async () => {
      const email = generateUniqueEmail('reset-attempts');
      const password = 'password123';

      const user = await createUser({
        data: {
          email,
          password: await bcrypt.hash(password, 12),
          emailVerifiedAt: new Date(),
          isActive: true,
          failedLoginAttempts: 3,
        },
      });

      const params = {
        email,
        password,
      };

      await loginUseCase.execute(params);

      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.failedLoginAttempts).toBe(0);
    });

    it('should unlock account if previously locked', async () => {
      const email = generateUniqueEmail('unlock');
      const password = 'password123';
      const lockUntil = new Date(Date.now() - 30 * 60 * 1000); // 30 minutes ago

      const user = await createUser({
        data: {
          email,
          password: await bcrypt.hash(password, 12),
          emailVerifiedAt: new Date(),
          isActive: true,
          lockedUntil: lockUntil,
        },
      });

      const params = {
        email,
        password,
      };

      await loginUseCase.execute(params);

      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.lockedUntil).toBeNull();
    });
  });

  describe('Failure Cases', () => {
    it('should throw error for non-existent email', async () => {
      const params = {
        email: generateUniqueEmail('nonexistent'),
        password: 'password123',
      };

      await expect(loginUseCase.execute(params)).rejects.toMatchObject({
        status: 401,
        code: 'errors.auth.invalidCredentials',
      });
    });

    it('should throw error for incorrect password', async () => {
      const email = generateUniqueEmail('wrong-password');

      await createUser({
        data: {
          email,
          password: await bcrypt.hash('correctPassword', 12),
          emailVerifiedAt: new Date(),
          isActive: true,
        },
      });

      const params = {
        email,
        password: 'wrongPassword',
      };

      await expect(loginUseCase.execute(params)).rejects.toMatchObject({
        status: 401,
        code: 'errors.auth.invalidCredentials',
      });
    });

    it('should throw error for inactive user', async () => {
      const email = generateUniqueEmail('inactive');
      const password = 'password123';

      await createUser({
        data: {
          email,
          password: await bcrypt.hash(password, 12),
          emailVerifiedAt: new Date(),
          isActive: false,
        },
      });

      const params = {
        email,
        password,
      };

      await expect(loginUseCase.execute(params)).rejects.toMatchObject({
        status: 401,
        code: 'errors.auth.accountDisabled',
      });
    });

    it('should throw error for unverified email', async () => {
      const email = generateUniqueEmail('unverified');
      const password = 'password123';

      await createUser({
        data: {
          email,
          password: await bcrypt.hash(password, 12),
          emailVerifiedAt: null,
          isActive: true,
        },
      });

      const params = {
        email,
        password,
      };

      await expect(loginUseCase.execute(params)).rejects.toMatchObject({
        status: 400,
        code: 'errors.auth.emailNotConfirmed',
      });
    });

    it('should throw error for locked account', async () => {
      const email = generateUniqueEmail('locked');
      const password = 'password123';
      const lockUntil = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes from now

      await createUser({
        data: {
          email,
          password: await bcrypt.hash(password, 12),
          emailVerifiedAt: new Date(),
          isActive: true,
          lockedUntil: lockUntil,
        },
      });

      const params = {
        email,
        password,
      };

      await expect(loginUseCase.execute(params)).rejects.toMatchObject({
        status: 401,
        code: 'errors.auth.accountLocked',
      });
    });

    it('should increment failed login attempts on wrong password', async () => {
      const email = generateUniqueEmail('increment-attempts');

      const user = await createUser({
        data: {
          email,
          password: await bcrypt.hash('correctPassword', 12),
          emailVerifiedAt: new Date(),
          isActive: true,
          failedLoginAttempts: 0,
        },
      });

      const params = {
        email,
        password: 'wrongPassword',
      };

      await expect(loginUseCase.execute(params)).rejects.toThrow();

      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.failedLoginAttempts).toBe(1);
    });

    it('should lock account after 5 failed attempts', async () => {
      const email = generateUniqueEmail('lock-account');

      const user = await createUser({
        data: {
          email,
          password: await bcrypt.hash('correctPassword', 12),
          emailVerifiedAt: new Date(),
          isActive: true,
          failedLoginAttempts: 5,
        },
      });

      const params = {
        email,
        password: 'wrongPassword',
      };

      await expect(loginUseCase.execute(params)).rejects.toThrow();

      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.failedLoginAttempts).toBe(6);
      expect(updatedUser?.lockedUntil).toBeDefined();
      expect(updatedUser?.lockedUntil).toBeAfter(new Date());
    });
  });

  describe('account enumeration (#113)', () => {
    const errorOf = async (params: { email: string; password: string }) => {
      const error = await loginUseCase.execute(params).then(
        () => {
          throw new Error('login unexpectedly succeeded');
        },
        (e: unknown) => e,
      );
      const { status, code } = error as { status: number; code: string };
      const { message } = error as Error;
      return { status, code, message };
    };

    const userWith = async (
      prefix: string,
      data: Partial<{
        isActive: boolean;
        emailVerifiedAt: Date | null;
      }>,
    ) => {
      const email = generateUniqueEmail(prefix);
      await createUser({
        data: {
          email,
          password: await bcrypt.hash('correctPassword', 12),
          emailVerifiedAt: new Date(),
          isActive: true,
          ...data,
        },
      });
      return email;
    };

    it('answers a wrong password on an unconfirmed, disabled or unknown account exactly like a plain wrong password', async () => {
      const wrongPassword = await errorOf({
        email: await userWith('enum-wrong', {}),
        password: 'wrongPassword',
      });
      const missing = await errorOf({
        email: generateUniqueEmail('enum-missing'),
        password: 'wrongPassword',
      });
      const unconfirmed = await errorOf({
        email: await userWith('enum-unconfirmed', { emailVerifiedAt: null }),
        password: 'wrongPassword',
      });
      const disabled = await errorOf({
        email: await userWith('enum-disabled', { isActive: false }),
        password: 'wrongPassword',
      });

      expect(wrongPassword).toEqual({
        status: 401,
        code: 'errors.auth.invalidCredentials',
        message: expect.any(String),
      });
      expect(missing).toEqual(wrongPassword);
      expect(unconfirmed).toEqual(wrongPassword);
      expect(disabled).toEqual(wrongPassword);
    });

    it('takes about as long for an unknown e-mail as for a wrong password (runs bcrypt either way)', async () => {
      const email = await userWith('enum-timing', {});
      const timed = async (params: { email: string; password: string }) => {
        const started = performance.now();
        await errorOf(params);
        return performance.now() - started;
      };

      const wrongPassword = await timed({ email, password: 'wrongPassword' });
      const missing = await timed({
        email: generateUniqueEmail('enum-timing-missing'),
        password: 'wrongPassword',
      });

      // bcrypt at cost 12 dominates both; skipping it makes `missing` a few ms.
      expect(missing).toBeGreaterThan(wrongPassword / 2);
    });

    it('still counts failed attempts on an unconfirmed account', async () => {
      const email = await userWith('enum-unconfirmed-count', {
        emailVerifiedAt: null,
      });

      await errorOf({ email, password: 'wrongPassword' });

      const user = await userModel.findOne({ where: { email } });
      expect(user?.failedLoginAttempts).toBe(1);
    });

    it('answers a locked account with accountLocked whatever the password, so the lock is not a password oracle', async () => {
      const email = generateUniqueEmail('enum-locked');
      await createUser({
        data: {
          email,
          password: await bcrypt.hash('correctPassword', 12),
          emailVerifiedAt: new Date(),
          isActive: true,
          lockedUntil: new Date(Date.now() + 30 * 60 * 1000),
        },
      });

      const right = await errorOf({ email, password: 'correctPassword' });
      const wrong = await errorOf({ email, password: 'wrongPassword' });

      expect(right.code).toBe('errors.auth.accountLocked');
      expect(wrong).toEqual(right);
    });
  });

  describe('Edge Cases', () => {
    it('should handle user with no organizations', async () => {
      const email = generateUniqueEmail('no-orgs');
      const password = 'password123';

      await createUser({
        data: {
          email,
          password: await bcrypt.hash(password, 12),
          emailVerifiedAt: new Date(),
          isActive: true,
        },
      });

      const params = {
        email,
        password,
      };

      const result = await loginUseCase.execute(params);

      expect(result.organizations).toHaveLength(0);
    });

    it('should handle user with multiple organizations', async () => {
      const email = generateUniqueEmail('multi-orgs');
      const password = 'password123';

      const user = await createUser({
        data: {
          email,
          password: await bcrypt.hash(password, 12),
          emailVerifiedAt: new Date(),
          isActive: true,
        },
      });

      // Create multiple organizations
      const org1 = await createOrganization({
        data: { name: 'Company 1' },
      });
      const org2 = await createOrganization({
        data: { name: 'Company 2' },
      });

      // Add user to both organizations
      await createOrganizationMember({
        data: {
          organizationId: org1.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      await createOrganizationMember({
        data: {
          organizationId: org2.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const params = {
        email,
        password,
      };

      const result = await loginUseCase.execute(params);

      expect(result.organizations).toHaveLength(2);
      expect(result.organizations.map((org) => org.name)).toContain(
        'Company 1',
      );
      expect(result.organizations.map((org) => org.name)).toContain(
        'Company 2',
      );
    });

    it('should only return active organizations', async () => {
      const email = generateUniqueEmail('inactive-orgs');
      const password = 'password123';

      const user = await createUser({
        data: {
          email,
          password: await bcrypt.hash(password, 12),
          emailVerifiedAt: new Date(),
          isActive: true,
        },
      });

      // Create active and inactive organizations
      const activeOrg = await createOrganization({
        data: { name: 'Active Company', isActive: true },
      });
      const inactiveOrg = await createOrganization({
        data: { name: 'Inactive Company', isActive: false },
      });

      // Add user to both organizations
      await createOrganizationMember({
        data: {
          organizationId: activeOrg.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      await createOrganizationMember({
        data: {
          organizationId: inactiveOrg.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const params = {
        email,
        password,
      };

      const result = await loginUseCase.execute(params);

      expect(result.organizations).toHaveLength(1);
      expect(result.organizations[0].name).toBe('Active Company');
    });

    it('should verify JWT token expiry is 24h', async () => {
      const email = generateUniqueEmail('jwt-expiry');
      const password = 'password123';

      await createUser({
        data: {
          email,
          password: await bcrypt.hash(password, 12),
          emailVerifiedAt: new Date(),
          isActive: true,
        },
      });

      const params = {
        email,
        password,
      };

      const result = await loginUseCase.execute(params);

      const decoded = jwt.verify(
        result.accessToken,
        process.env.JWT_PRIVATE_KEY || 'secret',
      ) as any;
      const now = Math.floor(Date.now() / 1000);
      const expiry = decoded.exp;

      // Should expire in approximately 24 hours (86400 seconds)
      expect(expiry - now).toBeGreaterThan(86300); // Allow 100 seconds tolerance
      expect(expiry - now).toBeLessThan(86500);
    });

    it('should verify password comparison works correctly', async () => {
      const email = generateUniqueEmail('password-compare');
      const originalPassword = 'password123';
      const hashedPassword = await bcrypt.hash(originalPassword, 12);

      const user = await createUser({
        data: {
          email,
          password: hashedPassword,
          emailVerifiedAt: new Date(),
          isActive: true,
        },
      });

      const params = {
        email,
        password: originalPassword,
      };

      const result = await loginUseCase.execute(params);

      expect(result.user.id).toBe(user.id);

      // Verify the password in database is still hashed
      const dbUser = await userModel.findByPk(user.id);
      expect(dbUser?.password).toBe(hashedPassword);
      expect(dbUser?.password).not.toBe(originalPassword);
    });
  });
});
