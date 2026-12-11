import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { AuditService } from '../../../../audit/audit.service';
import { GetCurrentMemberUseCase } from './get-current-member.useCase';
import { SecurityAlertService } from '../../../../audit/services/security-alert.service';
import { DeleteCustomerFieldUseCase } from './delete-customer-field.useCase';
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

describe('DeleteCustomerFieldUseCase', () => {
  let module: TestingModule;
  let deleteCustomerFieldUseCase: DeleteCustomerFieldUseCase;
  let sequelize: Sequelize;
  let customerFieldModel: typeof CustomerField;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        DeleteCustomerFieldUseCase,
        AuditService,
        GetCurrentMemberUseCase,
        SecurityAlertService,
      ],
    }).compile();

    deleteCustomerFieldUseCase = module.get<DeleteCustomerFieldUseCase>(
      DeleteCustomerFieldUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    customerFieldModel = sequelize.models.CustomerField as typeof CustomerField;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should soft delete customer field', async () => {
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
          name: 'Field To Delete',
          key: 'field_to_delete',
          type: CustomerFieldType.TEXT,
          createdByMemberId: member.id,
        },
      });

      await deleteCustomerFieldUseCase.execute({
        organizationId: organization.id,
        fieldId: field.id,
        deletedByUserId: user.id,
      });

      // Verify soft delete (deletedAt is set)
      const deletedField = await customerFieldModel
        .unscoped()
        .findByPk(field.id);
      expect(deletedField?.deletedAt).not.toBeNull();
      expect(deletedField?.deletedAt).toBeInstanceOf(Date);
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
        deleteCustomerFieldUseCase.execute({
          organizationId: organization.id,
          fieldId: randomUUID(),
          deletedByUserId: user.id,
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.customers.fieldNotFound',
      });
    });
  });
});
