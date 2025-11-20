import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../app.module';
import { ListCustomerFieldsUseCase } from './list-customer-fields.useCase';
import { createOrganizationWithCustomerProduct } from '../../../../../../tests/factories/organizationWithCustomerProduct.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';
import { MockEventsModule } from '../../../../../../tests/mocks/events.mockModule';
import { EventsModule } from '../../../../events/events.module';
import { createCustomerField } from '../../../../../../tests/factories/customerField.factory';
import { CustomerFieldType } from '../../../../../database/models/customer-field.model';

describe('ListCustomerFieldsUseCase', () => {
  let module: TestingModule;
  let listCustomerFieldsUseCase: ListCustomerFieldsUseCase;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideModule(EventsModule)
      .useModule(MockEventsModule)
      .compile();

    listCustomerFieldsUseCase = module.get<ListCustomerFieldsUseCase>(
      ListCustomerFieldsUseCase,
    );
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should list all customer fields', async () => {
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

      const field1 = await createCustomerField({
        data: {
          organizationId: organization.id,
          name: 'Field 1',
          key: 'field_1',
          type: CustomerFieldType.TEXT,
          createdByMemberId: member.id,
        },
      });

      const field2 = await createCustomerField({
        data: {
          organizationId: organization.id,
          name: 'Field 2',
          key: 'field_2',
          type: CustomerFieldType.NUMBER,
          createdByMemberId: member.id,
        },
      });

      const result = await listCustomerFieldsUseCase.execute({
        organizationId: organization.id,
        userId: user.id,
      });

      expect(result.data).toHaveLength(2);
      expect(result.data.map((f) => f.id)).toContain(field1.id);
      expect(result.data.map((f) => f.id)).toContain(field2.id);
    });

    it('should only return active fields', async () => {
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

      await createCustomerField({
        data: {
          organizationId: organization.id,
          name: 'Active Field',
          key: 'active_field',
          type: CustomerFieldType.TEXT,
          isActive: true,
          createdByMemberId: member.id,
        },
      });

      await createCustomerField({
        data: {
          organizationId: organization.id,
          name: 'Inactive Field',
          key: 'inactive_field',
          type: CustomerFieldType.TEXT,
          isActive: false,
          createdByMemberId: member.id,
        },
      });

      const result = await listCustomerFieldsUseCase.execute({
        organizationId: organization.id,
        userId: user.id,
      });

      expect(result.data).toHaveLength(1);
      expect(result.data[0].isActive).toBe(true);
      expect(result.data[0].name).toBe('Active Field');
    });

    it('should return fields ordered by displayOrder', async () => {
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

      await createCustomerField({
        data: {
          organizationId: organization.id,
          name: 'Field 3',
          key: 'field_3',
          type: CustomerFieldType.TEXT,
          displayOrder: 3,
          createdByMemberId: member.id,
        },
      });

      await createCustomerField({
        data: {
          organizationId: organization.id,
          name: 'Field 1',
          key: 'field_1',
          type: CustomerFieldType.TEXT,
          displayOrder: 1,
          createdByMemberId: member.id,
        },
      });

      await createCustomerField({
        data: {
          organizationId: organization.id,
          name: 'Field 2',
          key: 'field_2',
          type: CustomerFieldType.TEXT,
          displayOrder: 2,
          createdByMemberId: member.id,
        },
      });

      const result = await listCustomerFieldsUseCase.execute({
        organizationId: organization.id,
        userId: user.id,
      });

      expect(result.data).toHaveLength(3);
      expect(result.data[0].displayOrder).toBe(1);
      expect(result.data[1].displayOrder).toBe(2);
      expect(result.data[2].displayOrder).toBe(3);
    });

    it('should return empty array when no fields exist', async () => {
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

      const result = await listCustomerFieldsUseCase.execute({
        organizationId: organization.id,
        userId: user.id,
      });

      expect(result.data).toHaveLength(0);
    });
  });
});

