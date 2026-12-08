import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { AuditService } from '../../../../audit/audit.service';
import { GetCurrentMemberUseCase } from './get-current-member.useCase';
import { SecurityAlertService } from '../../../../audit/services/security-alert.service';
import { GetCustomerUseCase } from './get-customer.useCase';
import { Sequelize } from 'sequelize-typescript';
import Customer from '../../../../../database/models/customer.model';
import { createOrganizationWithCustomerProduct } from '../../../../../../tests/factories/organizationWithCustomerProduct.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';
import { NotFoundException } from '@nestjs/common';
import { createCustomer } from '../../../../../../tests/factories/customer.factory';
import { randomUUID } from 'node:crypto';

describe('GetCustomerUseCase', () => {
  let module: TestingModule;
  let getCustomerUseCase: GetCustomerUseCase;
  let sequelize: Sequelize;
  let customerModel: typeof Customer;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        GetCustomerUseCase,
        AuditService,
        GetCurrentMemberUseCase,
        SecurityAlertService,
      ],
    })
      .compile();

    getCustomerUseCase = module.get<GetCustomerUseCase>(GetCustomerUseCase);
    sequelize = module.get<Sequelize>(Sequelize);
    customerModel = sequelize.models.Customer as typeof Customer;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should get customer by id', async () => {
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
          email: 'test@example.com',
          phone: '+5511999999999',
          document: '12345678900',
          createdByMemberId: member.id,
        },
      });

      const result = await getCustomerUseCase.execute({
        organizationId: organization.id,
        customerId: customer.id,
        userId: user.id,
      });

      expect(result).toMatchObject({
        id: customer.id,
        organizationId: organization.id,
        name: 'Test Customer',
        email: 'test@example.com',
        phone: '+5511999999999',
        document: '12345678900',
        isActive: true,
        metadata: {},
      });
      expect(result.createdAt).toBeInstanceOf(Date);
      expect(result.updatedAt).toBeInstanceOf(Date);
    });

    it('should get customer with metadata', async () => {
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
          name: 'Customer With Metadata',
          metadata: { birthDate: '1990-01-01', children: 2 },
          createdByMemberId: member.id,
        },
      });

      const result = await getCustomerUseCase.execute({
        organizationId: organization.id,
        customerId: customer.id,
        userId: user.id,
      });

      expect(result.metadata).toEqual({
        birthDate: '1990-01-01',
        children: 2,
      });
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
        getCustomerUseCase.execute({
          organizationId: organization.id,
          customerId: randomUUID(),
          userId: user.id,
        }),
      ).rejects.toThrow(NotFoundException);
      await expect(
        getCustomerUseCase.execute({
          organizationId: organization.id,
          customerId: randomUUID(),
          userId: user.id,
        }),
      ).rejects.toThrow('Cliente não encontrado');
    });

    it('should throw NotFoundException when customer belongs to different organization', async () => {
      const organization1 = await createOrganizationWithCustomerProduct({
        data: { name: generateUniqueOrgName() },
      });

      const organization2 = await createOrganizationWithCustomerProduct({
        data: { name: generateUniqueOrgName() },
      });

      const user1 = await createUser({
        data: { email: generateUniqueEmail('user1') },
      });

      const user2 = await createUser({
        data: { email: generateUniqueEmail('user2') },
      });

      const member1 = await createOrganizationMember({
        data: {
          organizationId: organization1.id,
          userId: user1.id,
        },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization2.id,
          userId: user2.id,
        },
      });

      const customer = await createCustomer({
        data: {
          organizationId: organization1.id,
          name: 'Customer Org1',
          createdByMemberId: member1.id,
        },
      });

      // Try to get customer from org1 using user from org2
      await expect(
        getCustomerUseCase.execute({
          organizationId: organization2.id,
          customerId: customer.id,
          userId: user2.id,
        }),
      ).rejects.toThrow(NotFoundException);
      await expect(
        getCustomerUseCase.execute({
          organizationId: organization2.id,
          customerId: customer.id,
          userId: user2.id,
        }),
      ).rejects.toThrow('Cliente não encontrado');
    });
  });
});

