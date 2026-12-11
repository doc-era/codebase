import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { ProfileUseCase } from './profile.useCase';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { randomUUID } from 'node:crypto';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';

describe('ProfileUseCase', () => {
  let module: TestingModule;
  let profileUseCase: ProfileUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [ProfileUseCase],
    }).compile();

    profileUseCase = module.get<ProfileUseCase>(ProfileUseCase);
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should return user profile with all fields', async () => {
      const email = generateUniqueEmail('full-profile');
      const firstName = 'John';
      const lastName = 'Doe';

      const user = await createUser({
        data: {
          email,
          firstName,
          lastName,
          isActive: true,
          emailVerifiedAt: new Date(),
        },
      });

      const params = {
        userId: user.id,
      };

      const result = await profileUseCase.execute(params);

      expect(result).toMatchObject({
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone,
        isActive: user.isActive,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      });
    });

    it('should return correct user data', async () => {
      const email = generateUniqueEmail('correct-data');
      const firstName = 'Jane';
      const lastName = 'Smith';

      const user = await createUser({
        data: {
          email,
          firstName,
          lastName,
          isActive: true,
          emailVerifiedAt: new Date(),
        },
      });

      const params = {
        userId: user.id,
      };

      const result = await profileUseCase.execute(params);

      expect(result.id).toBe(user.id);
      expect(result.email).toBe(email);
      expect(result.firstName).toBe(firstName);
      expect(result.lastName).toBe(lastName);
      expect(result.phone).toBe(user.phone);
      expect(result.isActive).toBe(true);
    });
  });

  describe('Failure Cases', () => {
    it('should throw error for non-existent user', async () => {
      const params = {
        userId: randomUUID(),
      };

      await expect(profileUseCase.execute(params)).rejects.toMatchObject({
        status: 404,
        code: 'errors.auth.userNotFound',
      });
    });
  });

  describe('Edge Cases', () => {
    it('should return correct timestamps', async () => {
      const email = generateUniqueEmail('timestamps');

      const user = await createUser({
        data: {
          email,
          firstName: 'Test',
          lastName: 'User',
        },
      });

      const params = {
        userId: user.id,
      };

      const result = await profileUseCase.execute(params);

      expect(result.createdAt).toBeDefined();
      expect(result.updatedAt).toBeDefined();
      expect(result.createdAt).toBeInstanceOf(Date);
      expect(result.updatedAt).toBeInstanceOf(Date);
      expect(result.createdAt).toBeBefore(new Date());
      expect(result.updatedAt).toBeBefore(new Date());
    });

    it('should handle user with minimal data', async () => {
      const email = generateUniqueEmail('minimal');

      const user = await createUser({
        data: {
          email,
          // Only required fields
        },
      });

      const params = {
        userId: user.id,
      };

      const result = await profileUseCase.execute(params);

      expect(result).toMatchObject({
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone,
        isActive: user.isActive,
      });
    });

    it('should handle user with special characters in names', async () => {
      const email = generateUniqueEmail('special-chars');
      const firstName = 'José María';
      const lastName = "O'Connor-Smith";

      const user = await createUser({
        data: {
          email,
          firstName,
          lastName,
        },
      });

      const params = {
        userId: user.id,
      };

      const result = await profileUseCase.execute(params);

      expect(result.firstName).toBe(firstName);
      expect(result.lastName).toBe(lastName);
    });

    it('should handle inactive user', async () => {
      const email = generateUniqueEmail('inactive');

      const user = await createUser({
        data: {
          email,
          isActive: false,
        },
      });

      const params = {
        userId: user.id,
      };

      const result = await profileUseCase.execute(params);

      expect(result.isActive).toBe(false);
    });

    it('should handle user with all fields populated', async () => {
      const email = generateUniqueEmail('all-fields');
      const firstName = 'John';
      const lastName = 'Doe';
      const isActive = true;
      const emailVerifiedAt = new Date();

      const user = await createUser({
        data: {
          email,
          firstName,
          lastName,
          isActive,
          emailVerifiedAt,
        },
      });

      const params = {
        userId: user.id,
      };

      const result = await profileUseCase.execute(params);

      expect(result).toMatchObject({
        id: user.id,
        email,
        firstName,
        lastName,
        phone: user.phone,
        isActive,
      });
    });
  });
});
