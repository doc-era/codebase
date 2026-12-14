import { SendEmailUseCase } from '../../../../email/sendEmail.useCase';
import { getMessages } from '@doc-era/i18n';
import { Logger } from '@nestjs/common';
import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { MockEmailModule } from '../../../../../../tests/mocks/email.mockModule';
import { ResendVerificationEmailUseCase } from './resend-verification-email.useCase';
import { Sequelize } from 'sequelize-typescript';
import User from '../../../../../database/models/user.model';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';

describe('ResendVerificationEmailUseCase', () => {
  let module: TestingModule;
  let resendVerificationEmailUseCase: ResendVerificationEmailUseCase;
  let sequelize: Sequelize;
  let userModel: typeof User;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      imports: [MockEmailModule],
      providers: [ResendVerificationEmailUseCase],
    }).compile();

    resendVerificationEmailUseCase = module.get<ResendVerificationEmailUseCase>(
      ResendVerificationEmailUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    userModel = sequelize.models.User as typeof User;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should generate new verification token', async () => {
      const email = generateUniqueEmail('new-token');

      const user = await createUser({
        data: {
          email,
          emailVerifiedAt: null,
          emailVerificationToken: null,
          emailVerificationExpiresAt: null,
        },
      });

      const params = {
        email,
      };

      const result = await resendVerificationEmailUseCase.execute(params);

      expect(result).toMatchObject({
        message: getMessages('pt-BR').auth.api.verificationSent,
      });

      // Verify user was updated with new token
      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.emailVerificationToken).toBeDefined();
      expect(updatedUser?.emailVerificationToken).toMatch(/^[a-zA-Z0-9]+$/);
    });

    it('should set new expiry to 24h', async () => {
      const email = generateUniqueEmail('expiry');

      const user = await createUser({
        data: {
          email,
          emailVerifiedAt: null,
          emailVerificationToken: null,
          emailVerificationExpiresAt: null,
        },
      });

      const beforeRequest = new Date();

      const params = {
        email,
      };

      await resendVerificationEmailUseCase.execute(params);
      const afterRequest = new Date();

      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.emailVerificationExpiresAt).toBeDefined();

      // Should expire approximately 24 hours from now
      const expectedMin = new Date(
        beforeRequest.getTime() + 24 * 60 * 60 * 1000 - 1000,
      );
      const expectedMax = new Date(
        afterRequest.getTime() + 24 * 60 * 60 * 1000 + 1000,
      );

      expect(updatedUser?.emailVerificationExpiresAt).toBeAfter(expectedMin);
      expect(updatedUser?.emailVerificationExpiresAt).toBeBefore(expectedMax);
    });

    it('should update user with new token', async () => {
      const email = generateUniqueEmail('update-user');
      const oldToken = 'old-token-123';
      const oldExpiry = new Date(Date.now() + 60 * 60 * 1000); // 1 hour from now

      const user = await createUser({
        data: {
          email,
          emailVerifiedAt: null,
          emailVerificationToken: oldToken,
          emailVerificationExpiresAt: oldExpiry,
        },
      });

      const params = {
        email,
      };

      await resendVerificationEmailUseCase.execute(params);

      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.emailVerificationToken).toBeDefined();
      expect(updatedUser?.emailVerificationToken).not.toBe(oldToken);
      expect(updatedUser?.emailVerificationExpiresAt).toBeDefined();
      expect(updatedUser?.emailVerificationExpiresAt).not.toEqual(oldExpiry);
    });
  });

  describe('account enumeration (#113)', () => {
    const sent = getMessages('pt-BR').auth.api.verificationSent;

    const withSendSpy = async (
      fn: (send: jest.SpyInstance) => Promise<void>,
    ) => {
      const send = jest
        .spyOn(module.get(SendEmailUseCase), 'execute')
        .mockResolvedValue(undefined as any);
      try {
        await fn(send);
      } finally {
        send.mockRestore();
      }
    };

    it('answers an unknown e-mail like an unconfirmed one, and sends nothing', async () => {
      await withSendSpy(async (send) => {
        const result = await resendVerificationEmailUseCase.execute({
          email: generateUniqueEmail('nonexistent'),
        });

        expect(result).toEqual({ message: sent });
        expect(send).not.toHaveBeenCalled();
      });
    });

    it('answers an already-verified e-mail like an unconfirmed one, and sends nothing', async () => {
      await withSendSpy(async (send) => {
        const email = generateUniqueEmail('already-verified');
        const verifiedAt = new Date();
        const user = await createUser({
          data: { email, emailVerifiedAt: verifiedAt },
        });

        const result = await resendVerificationEmailUseCase.execute({ email });

        expect(result).toEqual({ message: sent });
        expect(send).not.toHaveBeenCalled();
        const after = await userModel.findByPk(user.id);
        expect(after?.emailVerificationToken).toBe(user.emailVerificationToken);
      });
    });

    it('words the answer so it does not confirm the account exists', () => {
      expect(sent).toMatch(/^Se /);
      expect(getMessages('en').auth.api.verificationSent).toMatch(/^If /);
    });
  });

  describe('Edge Cases', () => {
    it('should overwrite existing verification token', async () => {
      const email = generateUniqueEmail('overwrite');
      const oldToken = 'old-token-123';
      const oldExpiry = new Date(Date.now() + 60 * 60 * 1000); // 1 hour from now

      const user = await createUser({
        data: {
          email,
          emailVerifiedAt: null,
          emailVerificationToken: oldToken,
          emailVerificationExpiresAt: oldExpiry,
        },
      });

      const params = {
        email,
      };

      await resendVerificationEmailUseCase.execute(params);

      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.emailVerificationToken).toBeDefined();
      expect(updatedUser?.emailVerificationToken).not.toBe(oldToken);
      expect(updatedUser?.emailVerificationExpiresAt).toBeDefined();
      expect(updatedUser?.emailVerificationExpiresAt).not.toEqual(oldExpiry);
    });

    it('should generate unique tokens for different requests', async () => {
      const email = generateUniqueEmail('unique-tokens');

      const user = await createUser({
        data: {
          email,
          emailVerifiedAt: null,
          emailVerificationToken: null,
          emailVerificationExpiresAt: null,
        },
      });

      const params = {
        email,
      };

      // First request
      await resendVerificationEmailUseCase.execute(params);
      const firstToken = (await userModel.findByPk(user.id))
        ?.emailVerificationToken;

      // Second request
      await resendVerificationEmailUseCase.execute(params);
      const secondToken = (await userModel.findByPk(user.id))
        ?.emailVerificationToken;

      expect(firstToken).toBeDefined();
      expect(secondToken).toBeDefined();
      expect(firstToken).not.toBe(secondToken);
    });

    it('should verify expiry is exactly 24h from now', async () => {
      const email = generateUniqueEmail('exact-expiry');

      const user = await createUser({
        data: {
          email,
          emailVerifiedAt: null,
          emailVerificationToken: null,
          emailVerificationExpiresAt: null,
        },
      });

      const beforeRequest = new Date();

      const params = {
        email,
      };

      await resendVerificationEmailUseCase.execute(params);
      const afterRequest = new Date();

      const updatedUser = await userModel.findByPk(user.id);
      const expiry = updatedUser?.emailVerificationExpiresAt!;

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

    it('should handle user with existing verification token', async () => {
      const email = generateUniqueEmail('existing-token');
      const existingToken = 'existing-token-123';
      const existingExpiry = new Date(Date.now() + 60 * 60 * 1000); // 1 hour from now

      const user = await createUser({
        data: {
          email,
          emailVerifiedAt: null,
          emailVerificationToken: existingToken,
          emailVerificationExpiresAt: existingExpiry,
        },
      });

      const params = {
        email,
      };

      await resendVerificationEmailUseCase.execute(params);

      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.emailVerificationToken).toBeDefined();
      expect(updatedUser?.emailVerificationToken).not.toBe(existingToken);
      expect(updatedUser?.emailVerificationExpiresAt).toBeDefined();
      expect(updatedUser?.emailVerificationExpiresAt).not.toEqual(
        existingExpiry,
      );
    });

    it('should handle case-sensitive email matching', async () => {
      const email = generateUniqueEmail('Case-sensitive');
      const lowerEmail = email.toLowerCase();

      await createUser({
        data: {
          email: lowerEmail,
          emailVerifiedAt: null,
          emailVerificationToken: null,
          emailVerificationExpiresAt: null,
        },
      });

      const params = {
        email, // Different case
      };

      const result = await resendVerificationEmailUseCase.execute(params);

      expect(result).toMatchObject({
        message: getMessages('pt-BR').auth.api.verificationSent,
      });
    });

    it('should handle empty email gracefully', async () => {
      const params = {
        email: '',
      };

      await expect(
        resendVerificationEmailUseCase.execute(params),
      ).resolves.toEqual({
        message: getMessages('pt-BR').auth.api.verificationSent,
      });
    });

    it('should handle user with expired verification token', async () => {
      const email = generateUniqueEmail('expired-token');
      const expiredToken = 'expired-token-123';
      const expiredExpiry = new Date(Date.now() - 24 * 60 * 60 * 1000); // 24 hours ago

      const user = await createUser({
        data: {
          email,
          emailVerifiedAt: null,
          emailVerificationToken: expiredToken,
          emailVerificationExpiresAt: expiredExpiry,
        },
      });

      const params = {
        email,
      };

      const result = await resendVerificationEmailUseCase.execute(params);

      expect(result).toMatchObject({
        message: getMessages('pt-BR').auth.api.verificationSent,
      });

      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.emailVerificationToken).toBeDefined();
      expect(updatedUser?.emailVerificationToken).not.toBe(expiredToken);
      expect(updatedUser?.emailVerificationExpiresAt).toBeDefined();
      expect(updatedUser?.emailVerificationExpiresAt).toBeAfter(new Date());
    });
  });

  describe('email failure', () => {
    it('still succeeds and logs when the e-mail send throws', async () => {
      const send = jest
        .spyOn(module.get(SendEmailUseCase), 'execute')
        .mockRejectedValue(new Error('smtp down'));
      const logError = jest
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);
      try {
        const email = generateUniqueEmail('resend-mail-fail');
        const user = await createUser({
          data: { email, emailVerifiedAt: null },
        });

        const result = await resendVerificationEmailUseCase.execute({ email });

        expect(result).toMatchObject({
          message: getMessages('pt-BR').auth.api.verificationSent,
        });
        expect(send).toHaveBeenCalled();
        expect(logError).toHaveBeenCalledWith(
          'Failed to send verification email',
          expect.any(String),
          { email: user.email },
        );
      } finally {
        send.mockRestore();
        logError.mockRestore();
      }
    });
  });

  describe('email language', () => {
    it("sends the verification email in the user's language", async () => {
      const send = jest
        .spyOn(module.get(SendEmailUseCase), 'execute')
        .mockResolvedValue(undefined as any);
      try {
        for (const [language, subject] of [
          ['en', 'Confirm your email'],
          ['pt-BR', 'Confirme seu email'],
        ] as const) {
          send.mockClear();
          const email = generateUniqueEmail(`resend-${language.toLowerCase()}`);
          await createUser({
            data: { email, emailVerifiedAt: null, language },
          });
          await resendVerificationEmailUseCase.execute({
            email,
            locale: language === 'en' ? 'pt-BR' : 'en',
          });
          expect((send.mock.calls[0][0] as any).subject).toBe(subject);
        }
      } finally {
        send.mockRestore();
      }
    });
  });
});
