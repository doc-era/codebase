import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../app.module';
import { ValidateTokenUseCase } from './validate-token.useCase';
import { Sequelize } from 'sequelize-typescript';
import User from '../../../../../database/models/user.model';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { randomUUID } from 'node:crypto';
import * as jwt from 'jsonwebtoken';

describe('ValidateTokenUseCase', () => {
  let module: TestingModule;
  let validateTokenUseCase: ValidateTokenUseCase;
  let sequelize: Sequelize;
  let userModel: typeof User;

  // Helper for unique emails
  const generateUniqueEmail = (prefix: string = 'test') =>
    `${prefix}-${randomUUID()}@example.com`;

  // Helper to create valid JWT token
  const createValidToken = (userId: string, email: string) => {
    return jwt.sign(
      { sub: userId, email },
      process.env.JWT_PRIVATE_KEY || 'secret',
      { expiresIn: '24h' },
    );
  };

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    validateTokenUseCase =
      module.get<ValidateTokenUseCase>(ValidateTokenUseCase);
    sequelize = module.get<Sequelize>(Sequelize);
    userModel = sequelize.models.User as typeof User;
  });

  afterEach(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should validate valid JWT token', async () => {
      const email = generateUniqueEmail('valid-token');

      const user = await createUser({
        data: {
          email,
          isActive: true,
        },
      });

      const token = createValidToken(user.id, user.email);
      const params = { token };

      const result = await validateTokenUseCase.execute(params);

      expect(result).toMatchObject({
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        isActive: user.isActive,
      });
    });

    it('should return user data from token', async () => {
      const email = generateUniqueEmail('user-data');
      const firstName = 'John';
      const lastName = 'Doe';

      const user = await createUser({
        data: {
          email,
          firstName,
          lastName,
          isActive: true,
        },
      });

      const token = createValidToken(user.id, user.email);
      const params = { token };

      const result = await validateTokenUseCase.execute(params);

      expect(result.id).toBe(user.id);
      expect(result.email).toBe(email);
      expect(result.firstName).toBe(firstName);
      expect(result.lastName).toBe(lastName);
      expect(result.isActive).toBe(true);
    });

    it('should verify token signature', async () => {
      const email = generateUniqueEmail('signature');

      const user = await createUser({
        data: {
          email,
          isActive: true,
        },
      });

      const token = createValidToken(user.id, user.email);
      const params = { token };

      const result = await validateTokenUseCase.execute(params);

      expect(result).toBeDefined();
      expect(result.id).toBe(user.id);
    });
  });

  describe('Failure Cases', () => {
    it('should throw error for invalid token', async () => {
      const params = {
        token: 'invalid-token',
      };

      await expect(validateTokenUseCase.execute(params)).rejects.toThrow(
        'Token inválido',
      );
    });

    it('should throw error for expired token', async () => {
      const email = generateUniqueEmail('expired');

      const user = await createUser({
        data: {
          email,
          isActive: true,
        },
      });

      // Create expired token
      const expiredToken = jwt.sign(
        { sub: user.id, email },
        process.env.JWT_PRIVATE_KEY || 'secret',
        { expiresIn: '-1h' }, // Expired 1 hour ago
      );

      const params = { token: expiredToken };

      await expect(validateTokenUseCase.execute(params)).rejects.toThrow(
        'Token expirado',
      );
    });

    it('should throw error for inactive user', async () => {
      const email = generateUniqueEmail('inactive');

      const user = await createUser({
        data: {
          email,
          isActive: false,
        },
      });

      const token = createValidToken(user.id, user.email);
      const params = { token };

      await expect(validateTokenUseCase.execute(params)).rejects.toThrow(
        'Usuário inativo',
      );
    });

    it('should throw error for non-existent user', async () => {
      const nonExistentUserId = randomUUID();
      const email = generateUniqueEmail('nonexistent');

      const token = createValidToken(nonExistentUserId, email);
      const params = { token };

      await expect(validateTokenUseCase.execute(params)).rejects.toThrow(
        'Usuário não encontrado',
      );
    });
  });

  describe('Edge Cases', () => {
    it('should handle malformed tokens', async () => {
      const malformedTokens = [
        'not.a.token',
        'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.invalid',
        'Bearer token',
        'token',
        '',
        'null',
        'undefined',
      ];

      for (const malformedToken of malformedTokens) {
        const params = { token: malformedToken };
        await expect(validateTokenUseCase.execute(params)).rejects.toThrow();
      }
    });

    it('should verify token at exact expiry boundary', async () => {
      const email = generateUniqueEmail('exact-expiry');

      const user = await createUser({
        data: {
          email,
          isActive: true,
        },
      });

      // Create token that expires exactly now
      const now = Math.floor(Date.now() / 1000);
      const token = jwt.sign(
        { sub: user.id, email, exp: now },
        process.env.JWT_PRIVATE_KEY || 'secret',
      );

      const params = { token };

      // Should fail at exact expiry
      await expect(validateTokenUseCase.execute(params)).rejects.toThrow(
        'Token expirado',
      );
    });

    it('should validate token payload structure', async () => {
      const email = generateUniqueEmail('payload-structure');

      const user = await createUser({
        data: {
          email,
          isActive: true,
        },
      });

      // Create token with missing required fields
      const invalidToken = jwt.sign(
        { email }, // Missing 'sub' field
        process.env.JWT_PRIVATE_KEY || 'secret',
        { expiresIn: '24h' },
      );

      const params = { token: invalidToken };

      await expect(validateTokenUseCase.execute(params)).rejects.toThrow();
    });

    it('should handle token with wrong signature', async () => {
      const email = generateUniqueEmail('wrong-signature');

      const user = await createUser({
        data: {
          email,
          isActive: true,
        },
      });

      // Create token with wrong secret
      const wrongSignatureToken = jwt.sign(
        { sub: user.id, email },
        'wrong-secret',
        { expiresIn: '24h' },
      );

      const params = { token: wrongSignatureToken };

      await expect(validateTokenUseCase.execute(params)).rejects.toThrow(
        'Token inválido',
      );
    });

    it('should handle token with invalid user ID format', async () => {
      const email = generateUniqueEmail('invalid-user-id');

      const user = await createUser({
        data: {
          email,
          isActive: true,
        },
      });

      // Create token with invalid user ID
      const invalidUserIdToken = jwt.sign(
        { sub: 'invalid-uuid', email },
        process.env.JWT_PRIVATE_KEY || 'secret',
        { expiresIn: '24h' },
      );

      const params = { token: invalidUserIdToken };

      await expect(validateTokenUseCase.execute(params)).rejects.toThrow();
    });

    it('should handle token with missing email', async () => {
      const email = generateUniqueEmail('missing-email');

      const user = await createUser({
        data: {
          email,
          isActive: true,
        },
      });

      // Create token without email
      const noEmailToken = jwt.sign(
        { sub: user.id },
        process.env.JWT_PRIVATE_KEY || 'secret',
        { expiresIn: '24h' },
      );

      const params = { token: noEmailToken };

      await expect(validateTokenUseCase.execute(params)).rejects.toThrow();
    });

    it('should handle very long tokens', async () => {
      const email = generateUniqueEmail('long-token');

      const user = await createUser({
        data: {
          email,
          isActive: true,
        },
      });

      // Create token with very long payload
      const longPayload = { sub: user.id, email, extra: 'x'.repeat(10000) };
      const longToken = jwt.sign(
        longPayload,
        process.env.JWT_PRIVATE_KEY || 'secret',
        { expiresIn: '24h' },
      );

      const params = { token: longToken };

      const result = await validateTokenUseCase.execute(params);

      expect(result).toBeDefined();
      expect(result.id).toBe(user.id);
    });

    it('should handle token with special characters in email', async () => {
      const email = 'test+special@example.com';

      const user = await createUser({
        data: {
          email,
          isActive: true,
        },
      });

      const token = createValidToken(user.id, user.email);
      const params = { token };

      const result = await validateTokenUseCase.execute(params);

      expect(result).toBeDefined();
      expect(result.id).toBe(user.id);
      expect(result.email).toBe(email);
    });

    it('should handle case-sensitive email matching', async () => {
      const email = 'Test@Example.com';
      const lowerEmail = 'test@example.com';

      const user = await createUser({
        data: {
          email: lowerEmail,
          isActive: true,
        },
      });

      // Create token with different case email
      const token = createValidToken(user.id, email);
      const params = { token };

      // Should fail due to case sensitivity
      await expect(validateTokenUseCase.execute(params)).rejects.toThrow();
    });
  });
});
