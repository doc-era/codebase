import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../app.module';
import { GetCustomerFieldUseCase } from './get-customer-field.useCase';
import { createOrganizationWithCustomerProduct } from '../../../../../../tests/factories/organizationWithCustomerProduct.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';
import { NotFoundException } from '@nestjs/common';
import { MockEventsModule } from '../../../../../../tests/mocks/events.mockModule';
import { EventsModule } from '../../../../events/events.module';
import { createCustomerField } from '../../../../../../tests/factories/customerField.factory';
import { CustomerFieldType } from '../../../../../database/models/customer-field.model';
import { randomUUID } from 'node:crypto';

describe('GetCustomerFieldUseCase', () => {
  let module: TestingModule;
  let getCustomerFieldUseCase: GetCustomerFieldUseCase;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideModule(EventsModule)
      .useModule(MockEventsModule)
      .compile();

    getCustomerFieldUseCase = module.get<GetCustomerFieldUseCase>(
      GetCustomerFieldUseCase,
    );
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should get customer field by id', async () => {
      const organization = await createOrganizationWithCustomerProduct({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const field = await createCustomerField({
        data: {
          organizationId: organization.id,
          name: 'Test Field',
          key: 'test_field',
          type: CustomerFieldType.TEXT,
          createdByMemberId: member.id,
        },
      });

      const result = await getCustomerFieldUseCase.execute({
        organizationId: organization.id,
        fieldId: field.id,
        userId: user.id,
      });

      expect(result).toMatchObject({
        id: field.id,
        organizationId: organization.id,
        name: 'Test Field',
        key: 'test_field',
        type: CustomerFieldType.TEXT,
      });
    });

    it('should get customer field with all properties', async () => {
      const organization = await createOrganizationWithCustomerProduct({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      const field = await createCustomerField({
        data: {
          organizationId: organization.id,
          name: 'Complete Field',
          key: 'complete_field',
          type: CustomerFieldType.SELECT,
          isRequired: true,
          defaultValue: 'default',
          options: ['option1', 'option2'],
          validationRules: { min: 1 },
          displayOrder: 5,
          isActive: true,
          createdByMemberId: member.id,
        },
      });

      const result = await getCustomerFieldUseCase.execute({
        organizationId: organization.id,
        fieldId: field.id,
        userId: user.id,
      });

      expect(result.isRequired).toBe(true);
      expect(result.defaultValue).toBe('default');
      expect(result.options).toEqual(['option1', 'option2']);
      expect(result.validationRules).toEqual({ min: 1 });
      expect(result.displayOrder).toBe(5);
    });
  });

  describe('Error Cases', () => {
    it('should throw NotFoundException when field does not exist', async () => {
      const organization = await createOrganizationWithCustomerProduct({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
        },
      });

      await expect(
        getCustomerFieldUseCase.execute({
          organizationId: organization.id,
          fieldId: randomUUID(),
          userId: user.id,
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException when field belongs to different organization', async () => {
      const organization1 = await createOrganizationWithCustomerProduct({
        data: { name: generateUniqueOrgName() },
      });

      const organization2 = await createOrganizationWithCustomerProduct({
        data: { name: generateUniqueOrgName() },
      });

      const user1 = await createUser({
        data: { email: generateUniqueEmail('user1') },
      });

      const member1 = await createOrganizationMember({
        data: {
          organizationId: organization1.id,
          userId: user1.id,
        },
      });

      const field = await createCustomerField({
        data: {
          organizationId: organization1.id,
          name: 'Field Org1',
          key: 'field_org1',
          type: CustomerFieldType.TEXT,
          createdByMemberId: member1.id,
        },
      });

      const user2 = await createUser({
        data: { email: generateUniqueEmail('user2') },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization2.id,
          userId: user2.id,
        },
      });

      await expect(
        getCustomerFieldUseCase.execute({
          organizationId: organization2.id,
          fieldId: field.id,
          userId: user2.id,
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });
});

