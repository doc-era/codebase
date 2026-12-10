import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { AuditService } from '../../../../audit/audit.service';
import { GetCurrentMemberUseCase } from './get-current-member.useCase';
import { CustomerFieldValidationService } from '../services/customer-field-validation.service';
import { CustomerUpdatedPublisher } from '../events/customer-updated.publisher';
import { SecurityAlertService } from '../../../../audit/services/security-alert.service';
import { UpdateCustomerUseCase } from './update-customer.useCase';
import { Sequelize } from 'sequelize-typescript';
import Customer from '../../../../../database/models/customer.model';
import { createOrganizationWithCustomerProduct } from '../../../../../../tests/factories/organizationWithCustomerProduct.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';
import { NotFoundException, ConflictException } from '@nestjs/common';
import { createCustomer } from '../../../../../../tests/factories/customer.factory';
import { randomUUID } from 'node:crypto';

describe('UpdateCustomerUseCase', () => {
  let module: TestingModule;
  let updateCustomerUseCase: UpdateCustomerUseCase;
  let sequelize: Sequelize;
  let customerModel: typeof Customer;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        UpdateCustomerUseCase,
        AuditService,
        GetCurrentMemberUseCase,
        CustomerFieldValidationService,
        CustomerUpdatedPublisher,
        SecurityAlertService,
      ],
    }).compile();

    updateCustomerUseCase = module.get<UpdateCustomerUseCase>(
      UpdateCustomerUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    customerModel = sequelize.models.Customer as typeof Customer;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should update customer name', async () => {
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

      const customer = await createCustomer({
        data: {
          organizationId: organization.id,
          name: 'Old Name',
          createdByMemberId: member.id,
        },
      });

      const result = await updateCustomerUseCase.execute({
        organizationId: organization.id,
        customerId: customer.id,
        name: 'New Name',
        updatedByUserId: user.id,
      });

      expect(result.name).toBe('New Name');
      expect(result.id).toBe(customer.id);

      const updatedCustomer = await customerModel.findByPk(customer.id);
      expect(updatedCustomer?.name).toBe('New Name');
    });

    it('should update multiple fields', async () => {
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

      const customer = await createCustomer({
        data: {
          organizationId: organization.id,
          name: 'Old Name',
          email: 'old@example.com',
          phone: '+5511111111111',
          createdByMemberId: member.id,
        },
      });

      const result = await updateCustomerUseCase.execute({
        organizationId: organization.id,
        customerId: customer.id,
        name: 'New Name',
        email: 'new@example.com',
        phone: '+5522222222222',
        updatedByUserId: user.id,
      });

      expect(result.name).toBe('New Name');
      expect(result.email).toBe('new@example.com');
      expect(result.phone).toBe('+5522222222222');

      const updatedCustomer = await customerModel.findByPk(customer.id);
      expect(updatedCustomer?.name).toBe('New Name');
      expect(updatedCustomer?.email).toBe('new@example.com');
      expect(updatedCustomer?.phone).toBe('+5522222222222');
    });

    it('should update metadata by merging', async () => {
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

      const customer = await createCustomer({
        data: {
          organizationId: organization.id,
          name: 'Test Customer',
          metadata: { birthDate: '1990-01-01', city: 'São Paulo' },
          createdByMemberId: member.id,
        },
      });

      const result = await updateCustomerUseCase.execute({
        organizationId: organization.id,
        customerId: customer.id,
        metadata: { city: 'Rio de Janeiro', country: 'Brasil' },
        updatedByUserId: user.id,
      });

      expect(result.metadata).toEqual({
        birthDate: '1990-01-01',
        city: 'Rio de Janeiro',
        country: 'Brasil',
      });
    });

    it('should update isActive status', async () => {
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

      const customer = await createCustomer({
        data: {
          organizationId: organization.id,
          name: 'Active Customer',
          isActive: true,
          createdByMemberId: member.id,
        },
      });

      const result = await updateCustomerUseCase.execute({
        organizationId: organization.id,
        customerId: customer.id,
        isActive: false,
        updatedByUserId: user.id,
      });

      expect(result.isActive).toBe(false);

      const updatedCustomer = await customerModel.findByPk(customer.id);
      expect(updatedCustomer?.isActive).toBe(false);
    });

    it('should allow updating email to null', async () => {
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

      const customer = await createCustomer({
        data: {
          organizationId: organization.id,
          name: 'Customer With Email',
          email: 'test@example.com',
          createdByMemberId: member.id,
        },
      });

      const result = await updateCustomerUseCase.execute({
        organizationId: organization.id,
        customerId: customer.id,
        email: null,
        updatedByUserId: user.id,
      });

      expect(result.email).toBeNull();

      const updatedCustomer = await customerModel.findByPk(customer.id);
      expect(updatedCustomer?.email).toBeNull();
    });
  });

  describe('Error Cases', () => {
    it('should throw NotFoundException when customer does not exist', async () => {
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
        updateCustomerUseCase.execute({
          organizationId: organization.id,
          customerId: randomUUID(),
          name: 'New Name',
          updatedByUserId: user.id,
        }),
      ).rejects.toThrow(NotFoundException);
      await expect(
        updateCustomerUseCase.execute({
          organizationId: organization.id,
          customerId: randomUUID(),
          name: 'New Name',
          updatedByUserId: user.id,
        }),
      ).rejects.toThrow('Cliente não encontrado');
    });

    it('should throw ConflictException when email already exists', async () => {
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

      await createCustomer({
        data: {
          organizationId: organization.id,
          name: 'Customer 1',
          email: 'existing@example.com',
          createdByMemberId: member.id,
        },
      });

      const customer2 = await createCustomer({
        data: {
          organizationId: organization.id,
          name: 'Customer 2',
          email: 'other@example.com',
          createdByMemberId: member.id,
        },
      });

      await expect(
        updateCustomerUseCase.execute({
          organizationId: organization.id,
          customerId: customer2.id,
          email: 'existing@example.com',
          updatedByUserId: user.id,
        }),
      ).rejects.toThrow(ConflictException);
      await expect(
        updateCustomerUseCase.execute({
          organizationId: organization.id,
          customerId: customer2.id,
          email: 'existing@example.com',
          updatedByUserId: user.id,
        }),
      ).rejects.toThrow(
        'Já existe um cliente com este email nesta organização',
      );
    });

    it('should throw ConflictException when document already exists', async () => {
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

      await createCustomer({
        data: {
          organizationId: organization.id,
          name: 'Customer 1',
          document: '11111111111',
          createdByMemberId: member.id,
        },
      });

      const customer2 = await createCustomer({
        data: {
          organizationId: organization.id,
          name: 'Customer 2',
          document: '22222222222',
          createdByMemberId: member.id,
        },
      });

      await expect(
        updateCustomerUseCase.execute({
          organizationId: organization.id,
          customerId: customer2.id,
          document: '11111111111',
          updatedByUserId: user.id,
        }),
      ).rejects.toThrow(ConflictException);
      await expect(
        updateCustomerUseCase.execute({
          organizationId: organization.id,
          customerId: customer2.id,
          document: '11111111111',
          updatedByUserId: user.id,
        }),
      ).rejects.toThrow(
        'Já existe um cliente com este documento nesta organização',
      );
    });

    it('should not throw ConflictException when updating to same email', async () => {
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

      const customer = await createCustomer({
        data: {
          organizationId: organization.id,
          name: 'Customer',
          email: 'same@example.com',
          createdByMemberId: member.id,
        },
      });

      const result = await updateCustomerUseCase.execute({
        organizationId: organization.id,
        customerId: customer.id,
        name: 'Updated Name',
        email: 'same@example.com', // Same email
        updatedByUserId: user.id,
      });

      expect(result.email).toBe('same@example.com');
      expect(result.name).toBe('Updated Name');
    });
  });

  describe('language', () => {
    it('sets the language and null resets it to the organization default', async () => {
      const organization = await createOrganizationWithCustomerProduct({
        data: { name: generateUniqueOrgName() },
      });
      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });
      const customer = await createCustomer({
        data: { organizationId: organization.id, createdByMemberId: member.id },
      });
      const update = (params: { language?: 'en' | null; name?: string }) =>
        updateCustomerUseCase.execute({
          organizationId: organization.id,
          customerId: customer.id,
          updatedByUserId: user.id,
          ...params,
        });

      expect((await update({ language: 'en' })).language).toBe('en');
      // omitted: unchanged
      expect((await update({ name: 'Outro' })).language).toBe('en');
      expect((await update({ language: null })).language).toBeNull();
      expect((await customerModel.findByPk(customer.id))?.language).toBeNull();
    });
  });
});
