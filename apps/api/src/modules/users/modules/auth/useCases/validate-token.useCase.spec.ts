import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { ValidateTokenUseCase } from './validate-token.useCase';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { randomUUID } from 'node:crypto';
import * as jwt from 'jsonwebtoken';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';
import { generateValidToken } from '../../../../../../tests/helpers/token';
import {
  getJwtSecret,
  JWT_ALGORITHM,
  signAdminAccessToken,
} from '../../../../../shared/auth/jwt-config';

describe('ValidateTokenUseCase', () => {
  let module: TestingModule;
  let validateTokenUseCase: ValidateTokenUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [ValidateTokenUseCase],
    }).compile();

    validateTokenUseCase =
      module.get<ValidateTokenUseCase>(ValidateTokenUseCase);
  });

  afterAll(async () => {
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

      const token = generateValidToken(user.id, user.email);
      const params = { token };

      const result = await validateTokenUseCase.execute(params);

      expect(result).toMatchObject({
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          isActive: user.isActive,
        },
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

      const token = generateValidToken(user.id, user.email);
      const params = { token };

      const result = await validateTokenUseCase.execute(params);

      expect(result.user.id).toBe(user.id);
      expect(result.user.email).toBe(email);
      expect(result.user.firstName).toBe(firstName);
      expect(result.user.lastName).toBe(lastName);
      expect(result.user.isActive).toBe(true);
    });

    it('should verify token signature', async () => {
      const email = generateUniqueEmail('signature');

      const user = await createUser({
        data: {
          email,
          isActive: true,
        },
      });

      const token = generateValidToken(user.id, user.email);
      const params = { token };

      const result = await validateTokenUseCase.execute(params);

      expect(result).toBeDefined();
      expect(result.user.id).toBe(user.id);
      expect(result.user.email).toBe(user.email);
      expect(result.user.firstName).toBe(user.firstName);
      expect(result.user.lastName).toBe(user.lastName);
      expect(result.user.isActive).toBe(user.isActive);
    });
  });

  describe('Failure Cases', () => {
    it('should throw error for invalid token', async () => {
      const params = {
        token: 'invalid-token',
      };

      await expect(validateTokenUseCase.execute(params)).rejects.toMatchObject({
        status: 401,
        code: 'errors.auth.tokenInvalid',
      });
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

      await expect(validateTokenUseCase.execute(params)).rejects.toMatchObject({
        status: 401,
        code: 'errors.auth.tokenExpired',
      });
    });

    it('should throw tokenExpired for a correctly signed but expired token', async () => {
      const user = await createUser({
        data: { email: generateUniqueEmail('expired-signed'), isActive: true },
      });
      const expiredToken = jwt.sign(
        { sub: user.id, email: user.email },
        getJwtSecret(),
        { algorithm: JWT_ALGORITHM, audience: 'user', expiresIn: '-1h' },
      );

      await expect(
        validateTokenUseCase.execute({ token: expiredToken }),
      ).rejects.toMatchObject({
        status: 401,
        code: 'errors.auth.tokenExpired',
      });
    });

    it('should throw error for inactive user', async () => {
      const email = generateUniqueEmail('inactive');

      const user = await createUser({
        data: {
          email,
          isActive: false,
        },
      });

      const token = generateValidToken(user.id, user.email);
      const params = { token };

      await expect(validateTokenUseCase.execute(params)).rejects.toMatchObject({
        status: 401,
        code: 'errors.auth.accountDisabled',
      });
    });

    it('should throw error for non-existent user', async () => {
      const nonExistentUserId = randomUUID();
      const email = generateUniqueEmail('nonexistent');

      const token = generateValidToken(nonExistentUserId, email);
      const params = { token };

      await expect(validateTokenUseCase.execute(params)).rejects.toMatchObject({
        status: 401,
        code: 'errors.auth.userNotFound',
      });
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
      await expect(validateTokenUseCase.execute(params)).rejects.toMatchObject({
        status: 401,
        code: 'errors.auth.tokenExpired',
      });
    });

    it('should validate token payload structure', async () => {
      const email = generateUniqueEmail('payload-structure');

      await createUser({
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

    it('should reject a token without the user audience', async () => {
      const email = generateUniqueEmail('no-audience');

      const user = await createUser({ data: { email, isActive: true } });

      // Tokens issued before audiences were introduced must log in again
      const legacyToken = jwt.sign(
        { sub: user.id, email },
        process.env.JWT_PRIVATE_KEY || 'secret',
        { expiresIn: '24h' },
      );

      await expect(
        validateTokenUseCase.execute({ token: legacyToken }),
      ).rejects.toMatchObject({
        status: 401,
        code: 'errors.auth.tokenInvalid',
      });
    });

    it('should reject an admin token', async () => {
      const email = generateUniqueEmail('admin-audience');

      const user = await createUser({ data: { email, isActive: true } });

      const adminToken = signAdminAccessToken({ sub: user.id, email });

      await expect(
        validateTokenUseCase.execute({ token: adminToken }),
      ).rejects.toMatchObject({
        status: 401,
        code: 'errors.auth.tokenInvalid',
      });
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

      await expect(validateTokenUseCase.execute(params)).rejects.toMatchObject({
        status: 401,
        code: 'errors.auth.tokenInvalid',
      });
    });

    it('should handle token with invalid user ID format', async () => {
      const email = generateUniqueEmail('invalid-user-id');

      await createUser({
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
        { expiresIn: '24h', audience: 'user' },
      );

      const params = { token: longToken };

      const result = await validateTokenUseCase.execute(params);

      expect(result).toBeDefined();
      expect(result.user.id).toBe(user.id);
    });

    it('should handle token with special characters in email', async () => {
      const email = generateUniqueEmail('special-characters+');

      const user = await createUser({
        data: {
          email,
          isActive: true,
        },
      });

      const token = generateValidToken(user.id, user.email);
      const params = { token };

      const result = await validateTokenUseCase.execute(params);

      expect(result).toBeDefined();
      expect(result.user.id).toBe(user.id);
      expect(result.user.email).toBe(email);
    });

    it('should handle case-sensitive email matching', async () => {
      const email = generateUniqueEmail('Case-sensitive');
      const lowerEmail = email.toLowerCase();

      const user = await createUser({
        data: {
          email: lowerEmail,
          isActive: true,
        },
      });

      // Create token with different case email
      const token = generateValidToken(user.id, email);
      const params = { token };

      const result = await validateTokenUseCase.execute(params);

      expect(result).toMatchObject({
        user: {
          id: user.id,
          email: lowerEmail,
          firstName: user.firstName,
          lastName: user.lastName,
          isActive: user.isActive,
        },
      });
    });
  });
});
