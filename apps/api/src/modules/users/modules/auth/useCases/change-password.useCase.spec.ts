import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { ChangePasswordUseCase } from './change-password.useCase';
import { Sequelize } from 'sequelize-typescript';
import User from '../../../../../database/models/user.model';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { randomUUID } from 'node:crypto';
import * as bcrypt from 'bcrypt';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';

describe('ChangePasswordUseCase', () => {
  let module: TestingModule;
  let changePasswordUseCase: ChangePasswordUseCase;
  let sequelize: Sequelize;
  let userModel: typeof User;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [ChangePasswordUseCase],
    }).compile();

    changePasswordUseCase = module.get<ChangePasswordUseCase>(
      ChangePasswordUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    userModel = sequelize.models.User as typeof User;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should change password with valid current password', async () => {
      const email = generateUniqueEmail('change');
      const currentPassword = 'currentPassword123';
      const newPassword = 'newPassword123';

      const user = await createUser({
        data: {
          email,
          password: await bcrypt.hash(currentPassword, 12),
          isActive: true,
        },
      });

      const params = {
        userId: user.id,
        currentPassword,
        newPassword,
      };

      const result = await changePasswordUseCase.execute(params);

      expect(result).toMatchObject({
        message: 'Senha alterada com sucesso',
      });
    });

    it('should hash new password', async () => {
      const email = generateUniqueEmail('hash');
      const currentPassword = 'currentPassword123';
      const newPassword = 'newPassword123';

      const user = await createUser({
        data: {
          email,
          password: await bcrypt.hash(currentPassword, 12),
          isActive: true,
        },
      });

      const params = {
        userId: user.id,
        currentPassword,
        newPassword,
      };

      await changePasswordUseCase.execute(params);

      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.password).toBeDefined();
      expect(updatedUser?.password).not.toBe(newPassword);
      expect(updatedUser?.password).toMatch(/^\$2[aby]\$\d+\$/); // bcrypt hash pattern

      // Verify new password works
      const isValid = await bcrypt.compare(newPassword, updatedUser!.password);
      expect(isValid).toBe(true);
    });

    it('should update lastPasswordChangedAt', async () => {
      const email = generateUniqueEmail('timestamp');
      const currentPassword = 'currentPassword123';
      const newPassword = 'newPassword123';

      const user = await createUser({
        data: {
          email,
          password: await bcrypt.hash(currentPassword, 12),
          isActive: true,
          lastPasswordChangedAt: new Date(Date.now() - 24 * 60 * 60 * 1000), // 1 day ago
        },
      });

      const beforeChange = new Date();

      const params = {
        userId: user.id,
        currentPassword,
        newPassword,
      };

      await changePasswordUseCase.execute(params);
      const afterChange = new Date();

      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.lastPasswordChangedAt).toBeDefined();
      expect(updatedUser?.lastPasswordChangedAt).toBeAfter(beforeChange);
      expect(updatedUser?.lastPasswordChangedAt).toBeBefore(afterChange);
    });

    it('should reset failed login attempts', async () => {
      const email = generateUniqueEmail('reset-attempts');
      const currentPassword = 'currentPassword123';
      const newPassword = 'newPassword123';

      const user = await createUser({
        data: {
          email,
          password: await bcrypt.hash(currentPassword, 12),
          isActive: true,
          failedLoginAttempts: 3,
        },
      });

      const params = {
        userId: user.id,
        currentPassword,
        newPassword,
      };

      await changePasswordUseCase.execute(params);

      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.failedLoginAttempts).toBe(0);
    });

    it('should unlock account if locked', async () => {
      const email = generateUniqueEmail('unlock');
      const currentPassword = 'currentPassword123';
      const newPassword = 'newPassword123';
      const lockUntil = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes from now

      const user = await createUser({
        data: {
          email,
          password: await bcrypt.hash(currentPassword, 12),
          isActive: true,
          lockedUntil: lockUntil,
        },
      });

      const params = {
        userId: user.id,
        currentPassword,
        newPassword,
      };

      await changePasswordUseCase.execute(params);

      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.lockedUntil).toBeNull();
    });
  });

  describe('Failure Cases', () => {
    it('should throw error for non-existent user', async () => {
      const params = {
        userId: randomUUID(),
        currentPassword: 'currentPassword123',
        newPassword: 'newPassword123',
      };

      await expect(changePasswordUseCase.execute(params)).rejects.toMatchObject(
        { status: 404, code: 'errors.auth.userNotFound' },
      );
    });

    it('should throw error for incorrect current password', async () => {
      const email = generateUniqueEmail('wrong-current');
      const currentPassword = 'currentPassword123';
      const wrongPassword = 'wrongPassword123';
      const newPassword = 'newPassword123';

      const user = await createUser({
        data: {
          email,
          password: await bcrypt.hash(currentPassword, 12),
          isActive: true,
        },
      });

      const params = {
        userId: user.id,
        currentPassword: wrongPassword,
        newPassword,
      };

      await expect(changePasswordUseCase.execute(params)).rejects.toMatchObject(
        { status: 400, code: 'errors.auth.currentPasswordIncorrect' },
      );
    });

    it('should throw error if new password equals current password', async () => {
      const email = generateUniqueEmail('same-password');
      const currentPassword = 'currentPassword123';

      const user = await createUser({
        data: {
          email,
          password: await bcrypt.hash(currentPassword, 12),
          isActive: true,
        },
      });

      const params = {
        userId: user.id,
        currentPassword,
        newPassword: currentPassword, // Same as current
      };

      await expect(changePasswordUseCase.execute(params)).rejects.toMatchObject(
        { status: 400, code: 'errors.auth.newPasswordSameAsCurrent' },
      );
    });
  });

  describe('Edge Cases', () => {
    it('should verify new password is properly hashed', async () => {
      const email = generateUniqueEmail('hash-verification');
      const currentPassword = 'currentPassword123';
      const newPassword = 'complexPassword123!@#';

      const user = await createUser({
        data: {
          email,
          password: await bcrypt.hash(currentPassword, 12),
          isActive: true,
        },
      });

      const params = {
        userId: user.id,
        currentPassword,
        newPassword,
      };

      await changePasswordUseCase.execute(params);

      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.password).not.toBe(newPassword);

      // Verify new password works
      const isValid = await bcrypt.compare(newPassword, updatedUser!.password);
      expect(isValid).toBe(true);
    });

    it('should verify old password no longer works after change', async () => {
      const email = generateUniqueEmail('old-password');
      const currentPassword = 'currentPassword123';
      const newPassword = 'newPassword123';

      const user = await createUser({
        data: {
          email,
          password: await bcrypt.hash(currentPassword, 12),
          isActive: true,
        },
      });

      const params = {
        userId: user.id,
        currentPassword,
        newPassword,
      };

      await changePasswordUseCase.execute(params);

      const updatedUser = await userModel.findByPk(user.id);

      // Old password should no longer work
      const oldPasswordValid = await bcrypt.compare(
        currentPassword,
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

    it('should verify current password comparison works', async () => {
      const email = generateUniqueEmail('password-compare');
      const currentPassword = 'currentPassword123';
      const newPassword = 'newPassword123';

      const user = await createUser({
        data: {
          email,
          password: await bcrypt.hash(currentPassword, 12),
          isActive: true,
        },
      });

      const params = {
        userId: user.id,
        currentPassword,
        newPassword,
      };

      await changePasswordUseCase.execute(params);

      // Verify the password comparison worked correctly
      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.password).toBeDefined();
      expect(updatedUser?.password).not.toBe(currentPassword);
    });

    it('should handle case-sensitive password comparison', async () => {
      const email = generateUniqueEmail('case-sensitive');
      const currentPassword = 'CurrentPassword123';
      const wrongCasePassword = 'currentpassword123';
      const newPassword = 'newPassword123';

      const user = await createUser({
        data: {
          email,
          password: await bcrypt.hash(currentPassword, 12),
          isActive: true,
        },
      });

      const params = {
        userId: user.id,
        currentPassword: wrongCasePassword, // Different case
        newPassword,
      };

      await expect(changePasswordUseCase.execute(params)).rejects.toMatchObject(
        { status: 400, code: 'errors.auth.currentPasswordIncorrect' },
      );
    });

    it('should handle empty new password', async () => {
      const email = generateUniqueEmail('empty-new');
      const currentPassword = 'currentPassword123';
      const newPassword = ''; // Empty password

      const user = await createUser({
        data: {
          email,
          password: await bcrypt.hash(currentPassword, 12),
          isActive: true,
        },
      });

      const params = {
        userId: user.id,
        currentPassword,
        newPassword,
      };

      // Should still work (empty password is valid)
      const result = await changePasswordUseCase.execute(params);

      expect(result).toMatchObject({
        message: 'Senha alterada com sucesso',
      });

      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.password).toBeDefined();
    });

    it('should handle very long passwords', async () => {
      const email = generateUniqueEmail('long-password');
      const currentPassword = 'currentPassword123';
      const newPassword = 'a'.repeat(1000); // Very long password

      const user = await createUser({
        data: {
          email,
          password: await bcrypt.hash(currentPassword, 12),
          isActive: true,
        },
      });

      const params = {
        userId: user.id,
        currentPassword,
        newPassword,
      };

      const result = await changePasswordUseCase.execute(params);

      expect(result).toMatchObject({
        message: 'Senha alterada com sucesso',
      });

      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.password).toBeDefined();

      // Verify new password works
      const isValid = await bcrypt.compare(newPassword, updatedUser!.password);
      expect(isValid).toBe(true);
    });

    it('should handle special characters in passwords', async () => {
      const email = generateUniqueEmail('special-chars');
      const currentPassword = 'currentPassword123';
      const newPassword = 'P@ssw0rd!@#$%^&*()_+-=[]{}|;:,.<>?';

      const user = await createUser({
        data: {
          email,
          password: await bcrypt.hash(currentPassword, 12),
          isActive: true,
        },
      });

      const params = {
        userId: user.id,
        currentPassword,
        newPassword,
      };

      const result = await changePasswordUseCase.execute(params);

      expect(result).toMatchObject({
        message: 'Senha alterada com sucesso',
      });

      const updatedUser = await userModel.findByPk(user.id);

      // Verify new password works
      const isValid = await bcrypt.compare(newPassword, updatedUser!.password);
      expect(isValid).toBe(true);
    });
  });
});
