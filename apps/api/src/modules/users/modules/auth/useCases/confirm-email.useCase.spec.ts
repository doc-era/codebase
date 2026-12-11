import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { ConfirmEmailUseCase } from './confirm-email.useCase';
import { Sequelize } from 'sequelize-typescript';
import User from '../../../../../database/models/user.model';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { randomUUID } from 'node:crypto';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';

describe('ConfirmEmailUseCase', () => {
  let module: TestingModule;
  let confirmEmailUseCase: ConfirmEmailUseCase;
  let sequelize: Sequelize;
  let userModel: typeof User;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [ConfirmEmailUseCase],
    }).compile();

    confirmEmailUseCase = module.get<ConfirmEmailUseCase>(ConfirmEmailUseCase);
    sequelize = module.get<Sequelize>(Sequelize);
    userModel = sequelize.models.User as typeof User;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should verify email with valid token', async () => {
      const email = generateUniqueEmail('confirm');
      const token = randomUUID();
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours from now

      const user = await createUser({
        data: {
          email,
          emailVerificationToken: token,
          emailVerificationExpiresAt: expiresAt,
          emailVerifiedAt: null,
        },
      });

      const params = {
        token,
      };

      const result = await confirmEmailUseCase.execute(params);

      expect(result).toMatchObject({
        message: 'Email verificado com sucesso',
      });

      // Verify user was updated
      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.emailVerifiedAt).toBeDefined();
      expect(updatedUser?.emailVerificationToken).toBeNull();
      expect(updatedUser?.emailVerificationExpiresAt).toBeNull();
    });

    it('should set emailVerifiedAt timestamp', async () => {
      const email = generateUniqueEmail('timestamp');
      const token = randomUUID();
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

      const user = await createUser({
        data: {
          email,
          emailVerificationToken: token,
          emailVerificationExpiresAt: expiresAt,
          emailVerifiedAt: null,
        },
      });

      const beforeVerification = new Date();

      const params = {
        token,
      };

      await confirmEmailUseCase.execute(params);
      const afterVerification = new Date();

      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.emailVerifiedAt).toBeDefined();
      expect(updatedUser?.emailVerifiedAt).toBeAfter(beforeVerification);
      expect(updatedUser?.emailVerifiedAt).toBeBefore(afterVerification);
    });

    it('should clear verification token and expiry', async () => {
      const email = generateUniqueEmail('clear-token');
      const token = randomUUID();
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

      const user = await createUser({
        data: {
          email,
          emailVerificationToken: token,
          emailVerificationExpiresAt: expiresAt,
          emailVerifiedAt: null,
        },
      });

      const params = {
        token,
      };

      await confirmEmailUseCase.execute(params);

      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.emailVerificationToken).toBeNull();
      expect(updatedUser?.emailVerificationExpiresAt).toBeNull();
    });
  });

  describe('Failure Cases', () => {
    it('should throw error for invalid token', async () => {
      const params = {
        token: 'invalid-token',
      };

      await expect(confirmEmailUseCase.execute(params)).rejects.toMatchObject({
        status: 404,
        code: 'errors.auth.verificationTokenInvalid',
      });
    });

    it('should throw error for expired token', async () => {
      const email = generateUniqueEmail('expired');
      const token = randomUUID();
      const expiredAt = new Date(Date.now() - 24 * 60 * 60 * 1000); // 24 hours ago

      await createUser({
        data: {
          email,
          emailVerificationToken: token,
          emailVerificationExpiresAt: expiredAt,
          emailVerifiedAt: null,
        },
      });

      const params = {
        token,
      };

      await expect(confirmEmailUseCase.execute(params)).rejects.toMatchObject({
        status: 400,
        code: 'errors.auth.verificationTokenExpired',
      });
    });

    it('should throw error if email already verified', async () => {
      const email = generateUniqueEmail('already-verified');
      const token = randomUUID();
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

      await createUser({
        data: {
          email,
          emailVerificationToken: token,
          emailVerificationExpiresAt: expiresAt,
          emailVerifiedAt: new Date(), // Already verified
        },
      });

      const params = {
        token,
      };

      await expect(confirmEmailUseCase.execute(params)).rejects.toMatchObject({
        status: 400,
        code: 'errors.auth.emailAlreadyVerified',
      });
    });
  });

  describe('Edge Cases', () => {
    it('should handle multiple verification attempts', async () => {
      const email = generateUniqueEmail('multiple-attempts');
      const token = randomUUID();
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

      await createUser({
        data: {
          email,
          emailVerificationToken: token,
          emailVerificationExpiresAt: expiresAt,
          emailVerifiedAt: null,
        },
      });

      const params = {
        token,
      };

      // First verification should succeed
      const result1 = await confirmEmailUseCase.execute(params);
      expect(result1).toMatchObject({
        message: 'Email verificado com sucesso',
      });

      // Second attempt should fail
      await expect(confirmEmailUseCase.execute(params)).rejects.toMatchObject({
        status: 404,
        code: 'errors.auth.verificationTokenInvalid',
      });
    });

    it('should handle token that expires in the future', async () => {
      const email = generateUniqueEmail('future-expiry');
      const token = randomUUID();
      const futureExpiry = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000); // 2 days from now

      const user = await createUser({
        data: {
          email,
          emailVerificationToken: token,
          emailVerificationExpiresAt: futureExpiry,
          emailVerifiedAt: null,
        },
      });

      const params = {
        token,
      };

      const result = await confirmEmailUseCase.execute(params);

      expect(result).toMatchObject({
        message: 'Email verificado com sucesso',
      });

      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.emailVerifiedAt).toBeDefined();
    });

    it('should handle user with no verification token', async () => {
      const email = generateUniqueEmail('no-token');

      await createUser({
        data: {
          email,
          emailVerificationToken: null,
          emailVerificationExpiresAt: null,
          emailVerifiedAt: null,
        },
      });

      const params = {
        token: randomUUID(),
      };

      await expect(confirmEmailUseCase.execute(params)).rejects.toMatchObject({
        status: 404,
        code: 'errors.auth.verificationTokenInvalid',
      });
    });

    it('should handle case-sensitive token matching', async () => {
      const email = generateUniqueEmail('case-sensitive');
      const token = 'Token123';
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

      await createUser({
        data: {
          email,
          emailVerificationToken: token,
          emailVerificationExpiresAt: expiresAt,
          emailVerifiedAt: null,
        },
      });

      const params = {
        token: 'token123', // Different case
      };

      await expect(confirmEmailUseCase.execute(params)).rejects.toMatchObject({
        status: 404,
        code: 'errors.auth.verificationTokenInvalid',
      });
    });
  });
});
