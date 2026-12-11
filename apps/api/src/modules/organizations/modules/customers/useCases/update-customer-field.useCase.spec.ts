import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { AuditService } from '../../../../audit/audit.service';
import { GetCurrentMemberUseCase } from './get-current-member.useCase';
import { SecurityAlertService } from '../../../../audit/services/security-alert.service';
import { UpdateCustomerFieldUseCase } from './update-customer-field.useCase';
import { Sequelize } from 'sequelize-typescript';
import CustomerField from '../../../../../database/models/customer-field.model';
import { createOrganizationWithCustomerProduct } from '../../../../../../tests/factories/organizationWithCustomerProduct.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';
import { createCustomerField } from '../../../../../../tests/factories/customerField.factory';
import { CustomerFieldType } from '../../../../../database/models/customer-field.model';
import { randomUUID } from 'node:crypto';

describe('UpdateCustomerFieldUseCase', () => {
  let module: TestingModule;
  let updateCustomerFieldUseCase: UpdateCustomerFieldUseCase;
  let sequelize: Sequelize;
  let customerFieldModel: typeof CustomerField;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        UpdateCustomerFieldUseCase,
        AuditService,
        GetCurrentMemberUseCase,
        SecurityAlertService,
      ],
    }).compile();

    updateCustomerFieldUseCase = module.get<UpdateCustomerFieldUseCase>(
      UpdateCustomerFieldUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    customerFieldModel = sequelize.models.CustomerField as typeof CustomerField;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should update field name', async () => {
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
          name: 'Old Name',
          key: 'old_key',
          type: CustomerFieldType.TEXT,
          createdByMemberId: member.id,
        },
      });

      const result = await updateCustomerFieldUseCase.execute({
        organizationId: organization.id,
        fieldId: field.id,
        name: 'New Name',
        updatedByUserId: user.id,
      });

      expect(result.name).toBe('New Name');

      const updatedField = await customerFieldModel.findByPk(field.id);
      expect(updatedField?.name).toBe('New Name');
    });

    it('should update multiple properties', async () => {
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
          name: 'Old Name',
          key: 'old_key',
          type: CustomerFieldType.TEXT,
          isRequired: false,
          displayOrder: 1,
          createdByMemberId: member.id,
        },
      });

      const result = await updateCustomerFieldUseCase.execute({
        organizationId: organization.id,
        fieldId: field.id,
        name: 'New Name',
        isRequired: true,
        displayOrder: 5,
        updatedByUserId: user.id,
      });

      expect(result.name).toBe('New Name');
      expect(result.isRequired).toBe(true);
      expect(result.displayOrder).toBe(5);
    });

    it('should update select field options', async () => {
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
          name: 'Status',
          key: 'status',
          type: CustomerFieldType.SELECT,
          options: ['old1', 'old2'],
          createdByMemberId: member.id,
        },
      });

      const result = await updateCustomerFieldUseCase.execute({
        organizationId: organization.id,
        fieldId: field.id,
        options: ['new1', 'new2', 'new3'],
        updatedByUserId: user.id,
      });

      expect(result.options).toEqual(['new1', 'new2', 'new3']);
    });

    it('should update displayOrder', async () => {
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
          name: 'Field',
          key: 'test_field',
          type: CustomerFieldType.TEXT,
          displayOrder: 1,
          createdByMemberId: member.id,
        },
      });

      const result = await updateCustomerFieldUseCase.execute({
        organizationId: organization.id,
        fieldId: field.id,
        displayOrder: 10,
        updatedByUserId: user.id,
      });

      expect(result.displayOrder).toBe(10);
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
        updateCustomerFieldUseCase.execute({
          organizationId: organization.id,
          fieldId: randomUUID(),
          name: 'New Name',
          updatedByUserId: user.id,
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.customers.fieldNotFound',
      });
    });

    it('should throw ConflictException when key already exists', async () => {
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
          name: 'Field 1',
          key: 'existing_key',
          type: CustomerFieldType.TEXT,
          createdByMemberId: member.id,
        },
      });

      const field2 = await createCustomerField({
        data: {
          organizationId: organization.id,
          name: 'Field 2',
          key: 'other_key',
          type: CustomerFieldType.TEXT,
          createdByMemberId: member.id,
        },
      });

      await expect(
        updateCustomerFieldUseCase.execute({
          organizationId: organization.id,
          fieldId: field2.id,
          key: 'existing_key',
          updatedByUserId: user.id,
        }),
      ).rejects.toMatchObject({
        status: 409,
        code: 'errors.customers.fieldKeyExists',
      });
    });

    it('should throw BadRequestException when select field has no options', async () => {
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
          name: 'Status',
          key: 'status',
          type: CustomerFieldType.SELECT,
          options: ['option1'],
          createdByMemberId: member.id,
        },
      });

      await expect(
        updateCustomerFieldUseCase.execute({
          organizationId: organization.id,
          fieldId: field.id,
          options: [],
          updatedByUserId: user.id,
        }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.customers.selectNeedsOptions',
      });
    });
  });
});
