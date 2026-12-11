import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { ResetPasswordUseCase } from './reset-password.useCase';
import { Sequelize } from 'sequelize-typescript';
import User from '../../../../../database/models/user.model';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { randomUUID } from 'node:crypto';
import * as bcrypt from 'bcrypt';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';

describe('ResetPasswordUseCase', () => {
  let module: TestingModule;
  let resetPasswordUseCase: ResetPasswordUseCase;
  let sequelize: Sequelize;
  let userModel: typeof User;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [ResetPasswordUseCase],
    }).compile();

    resetPasswordUseCase =
      module.get<ResetPasswordUseCase>(ResetPasswordUseCase);
    sequelize = module.get<Sequelize>(Sequelize);
    userModel = sequelize.models.User as typeof User;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should reset password with valid token', async () => {
      const email = generateUniqueEmail('reset');
      const token = randomUUID();
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours from now
      const newPassword = 'newPassword123';

      await createUser({
        data: {
          email,
          password: await bcrypt.hash('oldPassword', 12),
          passwordResetToken: token,
          passwordResetExpiresAt: expiresAt,
          isActive: true,
        },
      });

      const params = {
        token,
        newPassword,
      };

      const result = await resetPasswordUseCase.execute(params);

      expect(result).toMatchObject({
        message: 'Senha foi redefinida com sucesso',
      });
    });

    it('should hash new password', async () => {
      const email = generateUniqueEmail('hash');
      const token = randomUUID();
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
      const newPassword = 'newPassword123';

      const user = await createUser({
        data: {
          email,
          password: await bcrypt.hash('oldPassword', 12),
          passwordResetToken: token,
          passwordResetExpiresAt: expiresAt,
          isActive: true,
        },
      });

      const params = {
        token,
        newPassword,
      };

      await resetPasswordUseCase.execute(params);

      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.password).toBeDefined();
      expect(updatedUser?.password).not.toBe(newPassword);
      expect(updatedUser?.password).toMatch(/^\$2[aby]\$\d+\$/); // bcrypt hash pattern

      // Verify new password works
      const isValid = await bcrypt.compare(newPassword, updatedUser!.password);
      expect(isValid).toBe(true);
    });

    it('should clear reset token and expiry', async () => {
      const email = generateUniqueEmail('clear');
      const token = randomUUID();
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
      const newPassword = 'newPassword123';

      const user = await createUser({
        data: {
          email,
          password: await bcrypt.hash('oldPassword', 12),
          passwordResetToken: token,
          passwordResetExpiresAt: expiresAt,
          isActive: true,
        },
      });

      const params = {
        token,
        newPassword,
      };

      await resetPasswordUseCase.execute(params);

      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.passwordResetToken).toBeNull();
      expect(updatedUser?.passwordResetExpiresAt).toBeNull();
    });

    it('should update lastPasswordChangedAt', async () => {
      const email = generateUniqueEmail('password-changed');
      const token = randomUUID();
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
      const newPassword = 'newPassword123';

      const user = await createUser({
        data: {
          email,
          password: await bcrypt.hash('oldPassword', 12),
          passwordResetToken: token,
          passwordResetExpiresAt: expiresAt,
          isActive: true,
          lastPasswordChangedAt: new Date(Date.now() - 24 * 60 * 60 * 1000), // 1 day ago
        },
      });

      const beforeReset = new Date();

      const params = {
        token,
        newPassword,
      };

      await resetPasswordUseCase.execute(params);
      const afterReset = new Date();

      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.lastPasswordChangedAt).toBeDefined();
      expect(updatedUser?.lastPasswordChangedAt).toBeAfter(beforeReset);
      expect(updatedUser?.lastPasswordChangedAt).toBeBefore(afterReset);
    });

    it('should reset failed login attempts', async () => {
      const email = generateUniqueEmail('reset-attempts');
      const token = randomUUID();
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
      const newPassword = 'newPassword123';

      const user = await createUser({
        data: {
          email,
          password: await bcrypt.hash('oldPassword', 12),
          passwordResetToken: token,
          passwordResetExpiresAt: expiresAt,
          isActive: true,
          failedLoginAttempts: 5,
        },
      });

      const params = {
        token,
        newPassword,
      };

      await resetPasswordUseCase.execute(params);

      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.failedLoginAttempts).toBe(0);
    });

    it('should unlock account if locked', async () => {
      const email = generateUniqueEmail('unlock');
      const token = randomUUID();
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
      const newPassword = 'newPassword123';
      const lockUntil = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes from now

      const user = await createUser({
        data: {
          email,
          password: await bcrypt.hash('oldPassword', 12),
          passwordResetToken: token,
          passwordResetExpiresAt: expiresAt,
          isActive: true,
          lockedUntil: lockUntil,
        },
      });

      const params = {
        token,
        newPassword,
      };

      await resetPasswordUseCase.execute(params);

      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.lockedUntil).toBeNull();
    });
  });

  describe('Failure Cases', () => {
    it('should throw error for invalid token', async () => {
      const params = {
        token: 'invalid-token',
        newPassword: 'newPassword123',
      };

      await expect(resetPasswordUseCase.execute(params)).rejects.toMatchObject({
        status: 400,
        code: 'errors.auth.resetTokenInvalid',
      });
    });

    it('should throw error for expired token', async () => {
      const email = generateUniqueEmail('expired');
      const token = randomUUID();
      const expiredAt = new Date(Date.now() - 24 * 60 * 60 * 1000); // 24 hours ago

      await createUser({
        data: {
          email,
          password: await bcrypt.hash('oldPassword', 12),
          passwordResetToken: token,
          passwordResetExpiresAt: expiredAt,
          isActive: true,
        },
      });

      const params = {
        token,
        newPassword: 'newPassword123',
      };

      await expect(resetPasswordUseCase.execute(params)).rejects.toMatchObject({
        status: 400,
        code: 'errors.auth.resetTokenInvalid',
      });
    });

    it('should throw error for inactive user', async () => {
      const email = generateUniqueEmail('inactive');
      const token = randomUUID();
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

      await createUser({
        data: {
          email,
          password: await bcrypt.hash('oldPassword', 12),
          passwordResetToken: token,
          passwordResetExpiresAt: expiresAt,
          isActive: false,
        },
      });

      const params = {
        token,
        newPassword: 'newPassword123',
      };

      await expect(resetPasswordUseCase.execute(params)).rejects.toMatchObject({
        status: 400,
        code: 'errors.auth.accountDisabled',
      });
    });
  });

  describe('Edge Cases', () => {
    it('should verify password is properly hashed', async () => {
      const email = generateUniqueEmail('hash-verification');
      const token = randomUUID();
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
      const newPassword = 'complexPassword123!@#';

      const user = await createUser({
        data: {
          email,
          password: await bcrypt.hash('oldPassword', 12),
          passwordResetToken: token,
          passwordResetExpiresAt: expiresAt,
          isActive: true,
        },
      });

      const params = {
        token,
        newPassword,
      };

      await resetPasswordUseCase.execute(params);

      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.password).not.toBe(newPassword);

      // Verify new password works
      const isValid = await bcrypt.compare(newPassword, updatedUser!.password);
      expect(isValid).toBe(true);
    });

    it('should verify old password no longer works', async () => {
      const email = generateUniqueEmail('old-password');
      const token = randomUUID();
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
      const oldPassword = 'oldPassword123';
      const newPassword = 'newPassword123';

      const user = await createUser({
        data: {
          email,
          password: await bcrypt.hash(oldPassword, 12),
          passwordResetToken: token,
          passwordResetExpiresAt: expiresAt,
          isActive: true,
        },
      });

      const params = {
        token,
        newPassword,
      };

      await resetPasswordUseCase.execute(params);

      const updatedUser = await userModel.findByPk(user.id);

      // Old password should no longer work
      const oldPasswordValid = await bcrypt.compare(
        oldPassword,
        updatedUser!.password,
      );
      expect(oldPasswordValid).toBe(false);

      // New password should work
      const newPasswordValid = await bcrypt.compare(
        newPassword,
        updatedUser!.password,
      );
      expect(newPasswordValid).toBe(true);
    });

    it('should handle token at exact expiry boundary', async () => {
      const email = generateUniqueEmail('exact-expiry');
      const token = randomUUID();
      const now = new Date();
      now.setTime(now.getTime() + 1000);

      const user = await createUser({
        data: {
          email,
          password: await bcrypt.hash('oldPassword', 12),
          passwordResetToken: token,
          passwordResetExpiresAt: now, // Exactly at current time
          isActive: true,
        },
      });

      const params = {
        token,
        newPassword: 'newPassword123',
      };

      // Should succeed if token expires exactly at current time
      const result = await resetPasswordUseCase.execute(params);

      expect(result).toMatchObject({
        message: 'Senha foi redefinida com sucesso',
      });

      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.passwordResetToken).toBeNull();
    });

    it('should handle case-sensitive token matching', async () => {
      const email = generateUniqueEmail('case-sensitive');
      const token = 'Token123';
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

      await createUser({
        data: {
          email,
          password: await bcrypt.hash('oldPassword', 12),
          passwordResetToken: token,
          passwordResetExpiresAt: expiresAt,
          isActive: true,
        },
      });

      const params = {
        token: 'token123', // Different case
        newPassword: 'newPassword123',
      };

      await expect(resetPasswordUseCase.execute(params)).rejects.toMatchObject({
        status: 400,
        code: 'errors.auth.resetTokenInvalid',
      });
    });

    it('should handle user with no reset token', async () => {
      const email = generateUniqueEmail('no-token');

      await createUser({
        data: {
          email,
          password: await bcrypt.hash('oldPassword', 12),
          passwordResetToken: null,
          passwordResetExpiresAt: null,
          isActive: true,
        },
      });

      const params = {
        token: randomUUID(),
        newPassword: 'newPassword123',
      };

      await expect(resetPasswordUseCase.execute(params)).rejects.toMatchObject({
        status: 400,
        code: 'errors.auth.resetTokenInvalid',
      });
    });

    it('should handle empty password', async () => {
      const email = generateUniqueEmail('empty-password');
      const token = randomUUID();
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

      const user = await createUser({
        data: {
          email,
          password: await bcrypt.hash('oldPassword', 12),
          passwordResetToken: token,
          passwordResetExpiresAt: expiresAt,
          isActive: true,
        },
      });

      const params = {
        token,
        newPassword: '', // Empty password
      };

      // Should still work (empty password is valid)
      const result = await resetPasswordUseCase.execute(params);

      expect(result).toMatchObject({
        message: 'Senha foi redefinida com sucesso',
      });

      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.password).toBeDefined();
    });
  });
});
