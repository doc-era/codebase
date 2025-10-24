import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../app.module';
import { UpdateProfileUseCase } from './update-profile.useCase';
import { Sequelize } from 'sequelize-typescript';
import User from '../../../../../database/models/user.model';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { randomUUID } from 'node:crypto';

describe('UpdateProfileUseCase', () => {
  let module: TestingModule;
  let updateProfileUseCase: UpdateProfileUseCase;
  let sequelize: Sequelize;
  let userModel: typeof User;

  // Helper for unique emails
  const generateUniqueEmail = (prefix: string = 'test') =>
    `${prefix}-${randomUUID()}@example.com`;

  // Helper for unique phone numbers
  const generateUniquePhone = () =>
    `+1${Math.floor(Math.random() * 9000000000) + 1000000000}`;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    updateProfileUseCase =
      module.get<UpdateProfileUseCase>(UpdateProfileUseCase);
    sequelize = module.get<Sequelize>(Sequelize);
    userModel = sequelize.models.User as typeof User;
  });

  afterEach(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should update firstName', async () => {
      const email = generateUniqueEmail('firstname');
      const newFirstName = 'UpdatedFirstName';

      const user = await createUser({
        data: {
          email,
          firstName: 'OriginalFirstName',
          lastName: 'LastName',
        },
      });

      const params = {
        userId: user.id,
        firstName: newFirstName,
      };

      const result = await updateProfileUseCase.execute(params);

      expect(result).toMatchObject({
        id: user.id,
        email: user.email,
        firstName: newFirstName,
        lastName: user.lastName,
      });

      // Verify database was updated
      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.firstName).toBe(newFirstName);
    });

    it('should update lastName', async () => {
      const email = generateUniqueEmail('lastname');
      const newLastName = 'UpdatedLastName';

      const user = await createUser({
        data: {
          email,
          firstName: 'FirstName',
          lastName: 'OriginalLastName',
        },
      });

      const params = {
        userId: user.id,
        lastName: newLastName,
      };

      const result = await updateProfileUseCase.execute(params);

      expect(result).toMatchObject({
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: newLastName,
      });

      // Verify database was updated
      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.lastName).toBe(newLastName);
    });

    it('should update phone', async () => {
      const email = generateUniqueEmail('phone');
      const newPhone = generateUniquePhone();

      const user = await createUser({
        data: {
          email,
          phone: '+1234567890',
        },
      });

      const params = {
        userId: user.id,
        phone: newPhone,
      };

      const result = await updateProfileUseCase.execute(params);

      expect(result).toMatchObject({
        id: user.id,
        email: user.email,
        phone: newPhone,
      });

      // Verify database was updated
      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.phone).toBe(newPhone);
    });

    it('should update multiple fields at once', async () => {
      const email = generateUniqueEmail('multiple');
      const newFirstName = 'NewFirstName';
      const newLastName = 'NewLastName';
      const newPhone = generateUniquePhone();

      const user = await createUser({
        data: {
          email,
          firstName: 'OriginalFirstName',
          lastName: 'OriginalLastName',
          phone: '+1234567890',
        },
      });

      const params = {
        userId: user.id,
        firstName: newFirstName,
        lastName: newLastName,
        phone: newPhone,
      };

      const result = await updateProfileUseCase.execute(params);

      expect(result).toMatchObject({
        id: user.id,
        email: user.email,
        firstName: newFirstName,
        lastName: newLastName,
        phone: newPhone,
      });

      // Verify database was updated
      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.firstName).toBe(newFirstName);
      expect(updatedUser?.lastName).toBe(newLastName);
      expect(updatedUser?.phone).toBe(newPhone);
    });

    it('should return updated user data', async () => {
      const email = generateUniqueEmail('return-data');
      const newFirstName = 'UpdatedFirstName';

      const user = await createUser({
        data: {
          email,
          firstName: 'OriginalFirstName',
        },
      });

      const params = {
        userId: user.id,
        firstName: newFirstName,
      };

      const result = await updateProfileUseCase.execute(params);

      expect(result).toMatchObject({
        id: user.id,
        email: user.email,
        firstName: newFirstName,
        lastName: user.lastName,
        phone: user.phone,
        createdAt: expect.any(Date),
        updatedAt: expect.any(Date),
      });
    });
  });

  describe('Failure Cases', () => {
    it('should throw error for non-existent user', async () => {
      const params = {
        userId: randomUUID(),
        firstName: 'NewFirstName',
      };

      await expect(updateProfileUseCase.execute(params)).rejects.toThrow(
        'Usuário não encontrado',
      );
    });

    it('should throw error if phone already in use by another user', async () => {
      const email1 = generateUniqueEmail('user1');
      const email2 = generateUniqueEmail('user2');
      const phone = generateUniquePhone();

      // Create first user with phone
      await createUser({
        data: {
          email: email1,
          phone,
        },
      });

      // Create second user
      const user2 = await createUser({
        data: {
          email: email2,
          phone: generateUniquePhone(),
        },
      });

      const params = {
        userId: user2.id,
        phone, // Try to use phone from first user
      };

      await expect(updateProfileUseCase.execute(params)).rejects.toThrow(
        'Este telefone já está em uso por outro usuário',
      );
    });
  });

  describe('Edge Cases', () => {
    it('should allow updating to null phone', async () => {
      const email = generateUniqueEmail('null-phone');

      const user = await createUser({
        data: {
          email,
          phone: '+1234567890',
        },
      });

      const params = {
        userId: user.id,
        phone: null,
      };

      const result = await updateProfileUseCase.execute(params);

      expect(result).toMatchObject({
        id: user.id,
        email: user.email,
        phone: null,
      });

      // Verify database was updated
      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.phone).toBeNull();
    });

    it('should allow same phone for same user', async () => {
      const email = generateUniqueEmail('same-phone');
      const phone = generateUniquePhone();

      const user = await createUser({
        data: {
          email,
          phone,
        },
      });

      const params = {
        userId: user.id,
        phone, // Same phone
      };

      const result = await updateProfileUseCase.execute(params);

      expect(result).toMatchObject({
        id: user.id,
        email: user.email,
        phone,
      });

      // Should not throw error
      expect(result).toBeDefined();
    });

    it('should only update provided fields (partial updates)', async () => {
      const email = generateUniqueEmail('partial');
      const originalFirstName = 'OriginalFirstName';
      const originalLastName = 'OriginalLastName';
      const originalPhone = '+1234567890';

      const user = await createUser({
        data: {
          email,
          firstName: originalFirstName,
          lastName: originalLastName,
          phone: originalPhone,
        },
      });

      const params = {
        userId: user.id,
        firstName: 'UpdatedFirstName',
        // lastName and phone not provided
      };

      const result = await updateProfileUseCase.execute(params);

      expect(result).toMatchObject({
        id: user.id,
        email: user.email,
        firstName: 'UpdatedFirstName',
        lastName: originalLastName, // Should remain unchanged
        phone: originalPhone, // Should remain unchanged
      });

      // Verify database was updated correctly
      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.firstName).toBe('UpdatedFirstName');
      expect(updatedUser?.lastName).toBe(originalLastName);
      expect(updatedUser?.phone).toBe(originalPhone);
    });

    it('should handle empty string values', async () => {
      const email = generateUniqueEmail('empty-strings');

      const user = await createUser({
        data: {
          email,
          firstName: 'OriginalFirstName',
          lastName: 'OriginalLastName',
        },
      });

      const params = {
        userId: user.id,
        firstName: '', // Empty string
        lastName: '', // Empty string
      };

      const result = await updateProfileUseCase.execute(params);

      expect(result).toMatchObject({
        id: user.id,
        email: user.email,
        firstName: '',
        lastName: '',
      });

      // Verify database was updated
      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.firstName).toBe('');
      expect(updatedUser?.lastName).toBe('');
    });

    it('should handle very long field values', async () => {
      const email = generateUniqueEmail('long-values');
      const longFirstName = 'A'.repeat(1000);
      const longLastName = 'B'.repeat(1000);

      const user = await createUser({
        data: {
          email,
          firstName: 'ShortFirstName',
          lastName: 'ShortLastName',
        },
      });

      const params = {
        userId: user.id,
        firstName: longFirstName,
        lastName: longLastName,
      };

      const result = await updateProfileUseCase.execute(params);

      expect(result).toMatchObject({
        id: user.id,
        email: user.email,
        firstName: longFirstName,
        lastName: longLastName,
      });

      // Verify database was updated
      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.firstName).toBe(longFirstName);
      expect(updatedUser?.lastName).toBe(longLastName);
    });

    it('should handle special characters in names', async () => {
      const email = generateUniqueEmail('special-chars');
      const specialFirstName = 'José María';
      const specialLastName = "O'Connor-Smith";

      const user = await createUser({
        data: {
          email,
          firstName: 'RegularFirstName',
          lastName: 'RegularLastName',
        },
      });

      const params = {
        userId: user.id,
        firstName: specialFirstName,
        lastName: specialLastName,
      };

      const result = await updateProfileUseCase.execute(params);

      expect(result).toMatchObject({
        id: user.id,
        email: user.email,
        firstName: specialFirstName,
        lastName: specialLastName,
      });

      // Verify database was updated
      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.firstName).toBe(specialFirstName);
      expect(updatedUser?.lastName).toBe(specialLastName);
    });

    it('should handle international phone numbers', async () => {
      const email = generateUniqueEmail('international-phone');
      const internationalPhone = '+55 11 99999-9999'; // Brazilian format

      const user = await createUser({
        data: {
          email,
          phone: '+1234567890',
        },
      });

      const params = {
        userId: user.id,
        phone: internationalPhone,
      };

      const result = await updateProfileUseCase.execute(params);

      expect(result).toMatchObject({
        id: user.id,
        email: user.email,
        phone: internationalPhone,
      });

      // Verify database was updated
      const updatedUser = await userModel.findByPk(user.id);
      expect(updatedUser?.phone).toBe(internationalPhone);
    });
  });
});
