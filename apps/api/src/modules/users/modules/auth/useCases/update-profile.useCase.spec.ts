import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { UpdateProfileUseCase } from './update-profile.useCase';
import { Sequelize } from 'sequelize-typescript';
import User from '../../../../../database/models/user.model';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { randomUUID } from 'node:crypto';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';
import { generateUniquePhone } from '../../../../../../tests/helpers/phone';
import { ConflictException } from '@nestjs/common';
import { ProfileUseCase } from './profile.useCase';
import { UpdateProfileDto } from '../dtos/update-profile.dto';
import { validateDto } from '../../../../../../tests/helpers/validation';

describe('UpdateProfileUseCase', () => {
  let module: TestingModule;
  let updateProfileUseCase: UpdateProfileUseCase;
  let sequelize: Sequelize;
  let userModel: typeof User;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [UpdateProfileUseCase, ProfileUseCase],
    }).compile();

    updateProfileUseCase =
      module.get<UpdateProfileUseCase>(UpdateProfileUseCase);
    sequelize = module.get<Sequelize>(Sequelize);
    userModel = sequelize.models.User as typeof User;
  });

  afterAll(async () => {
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
          phone: generateUniquePhone(),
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
          phone: generateUniquePhone(),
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
        new ConflictException('Este telefone já está em uso'),
      );
    });
  });

  describe('Edge Cases', () => {
    it('should allow updating to null phone', async () => {
      const email = generateUniqueEmail('null-phone');

      const user = await createUser({
        data: {
          email,
          phone: generateUniquePhone(),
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
      const originalPhone = generateUniquePhone();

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
      const internationalPhone = generateUniquePhone('55'); // Brazilian format

      const user = await createUser({
        data: {
          email,
          phone: generateUniquePhone(),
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

  describe('language', () => {
    it('persists the language and the profile returns it', async () => {
      const user = await createUser({
        data: { email: generateUniqueEmail('lang') },
      });
      expect(user.language).toBe('pt-BR');

      const result = await updateProfileUseCase.execute({
        userId: user.id,
        language: 'en',
      });
      expect(result.language).toBe('en');
      expect((await userModel.findByPk(user.id))?.language).toBe('en');

      const profile = await module
        .get(ProfileUseCase)
        .execute({ userId: user.id });
      expect(profile.language).toBe('en');
    });

    it('the DTO accepts the supported locales only (400 otherwise)', async () => {
      for (const language of ['pt-BR', 'en']) {
        expect(await validateDto(UpdateProfileDto, { language })).toEqual({
          ok: true,
          value: expect.objectContaining({ language }),
        });
      }
      for (const language of ['fr', 'pt', 'EN', '', null, 1]) {
        expect(await validateDto(UpdateProfileDto, { language })).toEqual({
          ok: false,
          keys: ['validation.invalidLanguage'],
        });
      }
    });
  });
});
