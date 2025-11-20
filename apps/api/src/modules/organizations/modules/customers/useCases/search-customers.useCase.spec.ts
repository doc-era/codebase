import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../app.module';
import { SearchCustomersUseCase } from './search-customers.useCase';
import { createOrganizationWithCustomerProduct } from '../../../../../../tests/factories/organizationWithCustomerProduct.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';
import { MockEventsModule } from '../../../../../../tests/mocks/events.mockModule';
import { EventsModule } from '../../../../events/events.module';
import { createCustomer } from '../../../../../../tests/factories/customer.factory';

describe('SearchCustomersUseCase', () => {
  let module: TestingModule;
  let searchCustomersUseCase: SearchCustomersUseCase;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideModule(EventsModule)
      .useModule(MockEventsModule)
      .compile();

    searchCustomersUseCase = module.get<SearchCustomersUseCase>(
      SearchCustomersUseCase,
    );
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should search customers by name', async () => {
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
          name: 'John Doe',
          createdByMemberId: member.id,
        },
      });

      await createCustomer({
        data: {
          organizationId: organization.id,
          name: 'Jane Smith',
          createdByMemberId: member.id,
        },
      });

      const result = await searchCustomersUseCase.execute({
        organizationId: organization.id,
        userId: user.id,
        query: 'John',
      });

      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('John Doe');
    });

    it('should search customers by email', async () => {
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
          email: 'john@example.com',
          createdByMemberId: member.id,
        },
      });

      await createCustomer({
        data: {
          organizationId: organization.id,
          name: 'Customer 2',
          email: 'jane@example.com',
          createdByMemberId: member.id,
        },
      });

      const result = await searchCustomersUseCase.execute({
        organizationId: organization.id,
        userId: user.id,
        query: 'john@example.com',
      });

      expect(result).toHaveLength(1);
      expect(result[0].email).toBe('john@example.com');
    });

    it('should search customers by phone', async () => {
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
          phone: '+5511999999999',
          createdByMemberId: member.id,
        },
      });

      await createCustomer({
        data: {
          organizationId: organization.id,
          name: 'Customer 2',
          phone: '+5522888888888',
          createdByMemberId: member.id,
        },
      });

      const result = await searchCustomersUseCase.execute({
        organizationId: organization.id,
        userId: user.id,
        query: '999999999',
      });

      expect(result).toHaveLength(1);
      expect(result[0].phone).toBe('+5511999999999');
    });

    it('should search customers by document', async () => {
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
          document: '12345678900',
          createdByMemberId: member.id,
        },
      });

      await createCustomer({
        data: {
          organizationId: organization.id,
          name: 'Customer 2',
          document: '98765432100',
          createdByMemberId: member.id,
        },
      });

      const result = await searchCustomersUseCase.execute({
        organizationId: organization.id,
        userId: user.id,
        query: '12345678900',
      });

      expect(result).toHaveLength(1);
      expect(result[0].document).toBe('12345678900');
    });

    it('should respect limit parameter', async () => {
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

      // Create 5 customers with similar names
      for (let i = 1; i <= 5; i++) {
        await createCustomer({
          data: {
            organizationId: organization.id,
            name: `Customer ${i}`,
            createdByMemberId: member.id,
          },
        });
      }

      const result = await searchCustomersUseCase.execute({
        organizationId: organization.id,
        userId: user.id,
        query: 'Customer',
        limit: 3,
      });

      expect(result.length).toBeLessThanOrEqual(3);
    });

    it('should return empty array when no matches found', async () => {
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

      const result = await searchCustomersUseCase.execute({
        organizationId: organization.id,
        userId: user.id,
        query: 'NonExistent',
      });

      expect(result).toHaveLength(0);
    });

    it('should be case insensitive', async () => {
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
          name: 'John Doe',
          createdByMemberId: member.id,
        },
      });

      const result = await searchCustomersUseCase.execute({
        organizationId: organization.id,
        userId: user.id,
        query: 'JOHN',
      });

      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('John Doe');
    });
  });
});

