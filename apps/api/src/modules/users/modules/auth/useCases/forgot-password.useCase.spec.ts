import { SendEmailUseCase } from '../../../../email/sendEmail.useCase';
import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { MockEmailModule } from '../../../../../../tests/mocks/email.mockModule';
import { ForgotPasswordUseCase } from './forgot-password.useCase';
import { Sequelize } from 'sequelize-typescript';
import User from '../../../../../database/models/user.model';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { randomUUID } from 'node:crypto';

describe('ForgotPasswordUseCase', () => {
  let module: TestingModule;
  let forgotPasswordUseCase: ForgotPasswordUseCase;
  let sequelize: Sequelize;
  let userModel: typeof User;

  // Helper for unique emails
  const generateUniqueEmail = (prefix: string = 'test') =>
    `${prefix}-${randomUUID()}@example.com`;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      imports: [MockEmailModule],
      providers: [ForgotPasswordUseCase],
    }).compile();

    forgotPasswordUseCase = module.get<ForgotPasswordUseCase>(
      ForgotPasswordUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    userModel = sequelize.models.User as typeof User;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should generate reset token for valid email', async () => {
      const email = generateUniqueEmail('reset-token');

      const user = await createUser({
        data: {
          email,
          isActive: true,
        },
      });

      const params = {
        email,
      };

      const result = await forgotPasswordUseCase.execute(params);

      expect(result).toMatchObject({
        message:
          'Se uma conta com este email existir, um link de redefinição de senha foi enviado.',
      });

      // Verify user was updated with reset token
      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.passwordResetToken).toBeDefined();
      expect(updatedUser?.passwordResetExpiresAt).toBeDefined();
    });

    it('should set token expiry to 24h', async () => {
      const email = generateUniqueEmail('expiry');

      const user = await createUser({
        data: {
          email,
          isActive: true,
        },
      });

      const beforeRequest = new Date();

      const params = {
        email,
      };

      await forgotPasswordUseCase.execute(params);
      const afterRequest = new Date();

      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.passwordResetExpiresAt).toBeDefined();

      // Should expire approximately 24 hours from now
      const expectedMin = new Date(
        beforeRequest.getTime() + 24 * 60 * 60 * 1000 - 1000,
      );
      const expectedMax = new Date(
        afterRequest.getTime() + 24 * 60 * 60 * 1000 + 1000,
      );

      expect(updatedUser?.passwordResetExpiresAt).toBeAfter(expectedMin);
      expect(updatedUser?.passwordResetExpiresAt).toBeBefore(expectedMax);
    });

    it("should return success message (security: don't reveal if user exists)", async () => {
      const email = generateUniqueEmail('security');

      await createUser({
        data: {
          email,
          isActive: true,
        },
      });

      const params = {
        email,
      };

      const result = await forgotPasswordUseCase.execute(params);

      // Should return generic message for security
      expect(result.message).toBe(
        'Se uma conta com este email existir, um link de redefinição de senha foi enviado.',
      );
    });

    it('should update user with reset token in database', async () => {
      const email = generateUniqueEmail('database-update');

      const user = await createUser({
        data: {
          email,
          isActive: true,
          passwordResetToken: null,
          passwordResetExpiresAt: null,
        },
      });

      const params = {
        email,
      };

      await forgotPasswordUseCase.execute(params);

      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.passwordResetToken).toBeDefined();
      expect(updatedUser?.passwordResetToken).toMatch(/^[a-zA-Z0-9]+$/);
      expect(updatedUser?.passwordResetExpiresAt).toBeDefined();
    });
  });

  describe('Failure Cases', () => {
    it('should return generic message for non-existent email (security)', async () => {
      const params = {
        email: generateUniqueEmail('nonexistent'),
      };

      const result = await forgotPasswordUseCase.execute(params);

      // Should return same message for security (don't reveal if user exists)
      expect(result.message).toBe(
        'Se uma conta com este email existir, um link de redefinição de senha foi enviado.',
      );
    });

    it('should return generic message for inactive user (security)', async () => {
      const email = generateUniqueEmail('inactive');

      await createUser({
        data: {
          email,
          isActive: false,
        },
      });

      const params = {
        email,
      };

      const result = await forgotPasswordUseCase.execute(params);

      // Should return same message for security
      expect(result.message).toBe(
        'Se uma conta com este email existir, um link de redefinição de senha foi enviado.',
      );
    });
  });

  describe('Edge Cases', () => {
    it('should generate unique tokens for different users', async () => {
      const email1 = generateUniqueEmail('user1');
      const email2 = generateUniqueEmail('user2');

      const user1 = await createUser({
        data: {
          email: email1,
          isActive: true,
        },
      });

      const user2 = await createUser({
        data: {
          email: email2,
          isActive: true,
        },
      });

      const params1 = { email: email1 };
      const params2 = { email: email2 };

      await forgotPasswordUseCase.execute(params1);
      await forgotPasswordUseCase.execute(params2);

      const updatedUser1 = await userModel.findByPk(user1.id);
      const updatedUser2 = await userModel.findByPk(user2.id);

      expect(updatedUser1?.passwordResetToken).toBeDefined();
      expect(updatedUser2?.passwordResetToken).toBeDefined();
      expect(updatedUser1?.passwordResetToken).not.toBe(
        updatedUser2?.passwordResetToken,
      );
    });

    it('should overwrite existing reset token if requested again', async () => {
      const email = generateUniqueEmail('overwrite');

      const user = await createUser({
        data: {
          email,
          isActive: true,
          passwordResetToken: 'old-token',
          passwordResetExpiresAt: new Date(Date.now() + 60 * 60 * 1000), // 1 hour from now
        },
      });

      const params = {
        email,
      };

      await forgotPasswordUseCase.execute(params);

      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.passwordResetToken).toBeDefined();
      expect(updatedUser?.passwordResetToken).not.toBe('old-token');
      expect(updatedUser?.passwordResetExpiresAt).toBeDefined();
    });

    it('should verify token expiry is exactly 24h from now', async () => {
      const email = generateUniqueEmail('exact-expiry');

      const user = await createUser({
        data: {
          email,
          isActive: true,
        },
      });

      const beforeRequest = new Date();

      const params = {
        email,
      };

      await forgotPasswordUseCase.execute(params);
      const afterRequest = new Date();

      const updatedUser = await userModel.findByPk(user.id);
      const expiry = updatedUser?.passwordResetExpiresAt!;

      // Should be approximately 24 hours from execution time
      const expectedMin = new Date(
        beforeRequest.getTime() + 24 * 60 * 60 * 1000 - 1000,
      );
      const expectedMax = new Date(
        afterRequest.getTime() + 24 * 60 * 60 * 1000 + 1000,
      );

      expect(expiry).toBeAfter(expectedMin);
      expect(expiry).toBeBefore(expectedMax);
    });

    it('should handle user with existing reset token', async () => {
      const email = generateUniqueEmail('existing-token');
      const oldToken = 'existing-token-123';
      const oldExpiry = new Date(Date.now() + 60 * 60 * 1000); // 1 hour from now

      const user = await createUser({
        data: {
          email,
          isActive: true,
          passwordResetToken: oldToken,
          passwordResetExpiresAt: oldExpiry,
        },
      });

      const params = {
        email,
      };

      await forgotPasswordUseCase.execute(params);

      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.passwordResetToken).toBeDefined();
      expect(updatedUser?.passwordResetToken).not.toBe(oldToken);
      expect(updatedUser?.passwordResetExpiresAt).not.toEqual(oldExpiry);
    });

    it('should handle case-sensitive email matching', async () => {
      const email = generateUniqueEmail('case-Sensitive');
      const lowerEmail = email.toLowerCase();

      const user = await createUser({
        data: {
          email: lowerEmail,
          isActive: true,
        },
      });

      const params = {
        email, // Different case
      };

      // Should not find user due to case sensitivity
      const result = await forgotPasswordUseCase.execute(params);

      expect(result.message).toBe(
        'Se uma conta com este email existir, um link de redefinição de senha foi enviado.',
      );

      // User should not have been updated
      const unchangedUser = await userModel.findByPk(user.id);
      expect(unchangedUser?.passwordResetToken).not.toBeNull();
    });

    it('should handle empty email gracefully', async () => {
      const params = {
        email: '',
      };

      const result = await forgotPasswordUseCase.execute(params);

      expect(result.message).toBe(
        'Se uma conta com este email existir, um link de redefinição de senha foi enviado.',
      );
    });
  });

  describe('email language', () => {
    let send: jest.SpyInstance;
    beforeEach(() => {
      send = jest
        .spyOn(module.get(SendEmailUseCase), 'execute')
        .mockResolvedValue(undefined as any);
    });
    afterEach(() => send.mockRestore());

    it("follows the user's saved language, not the request's", async () => {
      const email = generateUniqueEmail('lang-en');
      await createUser({ data: { email, isActive: true, language: 'en' } });

      await forgotPasswordUseCase.execute({ email, locale: 'pt-BR' });

      const arg = send.mock.calls[0][0] as any;
      expect(arg.subject).toBe('Password reset');
      expect(arg.html).toContain('We received a request');
      expect(arg.html).not.toContain('Recebemos');
    });

    it('keeps Portuguese for a pt-BR user even when requested in English', async () => {
      const email = generateUniqueEmail('lang-pt');
      await createUser({ data: { email, isActive: true, language: 'pt-BR' } });

      await forgotPasswordUseCase.execute({ email, locale: 'en' });

      const arg = send.mock.calls[0][0] as any;
      expect(arg.subject).toBe('Redefinição de Senha');
      expect(arg.html).toContain('Recebemos uma solicitação');
    });
  });
});
