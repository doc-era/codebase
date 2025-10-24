import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../app.module';
import { ProfileUseCase } from './profile.useCase';
import { Sequelize } from 'sequelize-typescript';
import User from '../../../../../database/models/user.model';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { randomUUID } from 'node:crypto';

describe('ProfileUseCase', () => {
  let module: TestingModule;
  let profileUseCase: ProfileUseCase;
  let sequelize: Sequelize;
  let userModel: typeof User;

  // Helper for unique emails
  const generateUniqueEmail = (prefix: string = 'test') =>
    `${prefix}-${randomUUID()}@example.com`;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    profileUseCase = module.get<ProfileUseCase>(ProfileUseCase);
    sequelize = module.get<Sequelize>(Sequelize);
    userModel = sequelize.models.User as typeof User;
  });

  afterEach(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should return user profile with all fields', async () => {
      const email = generateUniqueEmail('full-profile');
      const firstName = 'John';
      const lastName = 'Doe';
      const phone = '+1234567890';

      const user = await createUser({
        data: {
          email,
          firstName,
          lastName,
          phone,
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
        emailVerifiedAt: user.emailVerifiedAt,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      });
    });

    it('should return correct user data', async () => {
      const email = generateUniqueEmail('correct-data');
      const firstName = 'Jane';
      const lastName = 'Smith';
      const phone = '+1987654321';

      const user = await createUser({
        data: {
          email,
          firstName,
          lastName,
          phone,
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
      expect(result.phone).toBe(phone);
      expect(result.isActive).toBe(true);
      expect(result.emailVerifiedAt).toBeDefined();
    });
  });

  describe('Failure Cases', () => {
    it('should throw error for non-existent user', async () => {
      const params = {
        userId: randomUUID(),
      };

      await expect(profileUseCase.execute(params)).rejects.toThrow(
        'Usuário não encontrado',
      );
    });
  });

  describe('Edge Cases', () => {
    it('should return null for optional fields', async () => {
      const email = generateUniqueEmail('null-fields');

      const user = await createUser({
        data: {
          email,
          firstName: null,
          lastName: null,
          phone: null,
          isActive: true,
          emailVerifiedAt: null,
        },
      });

      const params = {
        userId: user.id,
      };

      const result = await profileUseCase.execute(params);

      expect(result).toMatchObject({
        id: user.id,
        email: user.email,
        firstName: null,
        lastName: null,
        phone: null,
        isActive: user.isActive,
        emailVerifiedAt: null,
      });
    });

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
        emailVerifiedAt: user.emailVerifiedAt,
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

    it('should handle user with international phone number', async () => {
      const email = generateUniqueEmail('international-phone');
      const phone = '+55 11 99999-9999';

      const user = await createUser({
        data: {
          email,
          phone,
        },
      });

      const params = {
        userId: user.id,
      };

      const result = await profileUseCase.execute(params);

      expect(result.phone).toBe(phone);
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

    it('should handle user with unverified email', async () => {
      const email = generateUniqueEmail('unverified');

      const user = await createUser({
        data: {
          email,
          emailVerifiedAt: null,
        },
      });

      const params = {
        userId: user.id,
      };

      const result = await profileUseCase.execute(params);

      expect(result.emailVerifiedAt).toBeNull();
    });

    it('should handle user with very long names', async () => {
      const email = generateUniqueEmail('long-names');
      const longFirstName = 'A'.repeat(1000);
      const longLastName = 'B'.repeat(1000);

      const user = await createUser({
        data: {
          email,
          firstName: longFirstName,
          lastName: longLastName,
        },
      });

      const params = {
        userId: user.id,
      };

      const result = await profileUseCase.execute(params);

      expect(result.firstName).toBe(longFirstName);
      expect(result.lastName).toBe(longLastName);
    });

    it('should handle user with empty string fields', async () => {
      const email = generateUniqueEmail('empty-strings');

      const user = await createUser({
        data: {
          email,
          firstName: '',
          lastName: '',
          phone: '',
        },
      });

      const params = {
        userId: user.id,
      };

      const result = await profileUseCase.execute(params);

      expect(result.firstName).toBe('');
      expect(result.lastName).toBe('');
      expect(result.phone).toBe('');
    });

    it('should handle user with all fields populated', async () => {
      const email = generateUniqueEmail('all-fields');
      const firstName = 'John';
      const lastName = 'Doe';
      const phone = '+1234567890';
      const isActive = true;
      const emailVerifiedAt = new Date();

      const user = await createUser({
        data: {
          email,
          firstName,
          lastName,
          phone,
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
        phone,
        isActive,
        emailVerifiedAt,
      });
    });
  });
});
