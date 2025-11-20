import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../app.module';
import { ListCustomersUseCase } from './list-customers.useCase';
import { createOrganizationWithCustomerProduct } from '../../../../../../tests/factories/organizationWithCustomerProduct.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';
import { MockEventsModule } from '../../../../../../tests/mocks/events.mockModule';
import { EventsModule } from '../../../../events/events.module';
import { createCustomer } from '../../../../../../tests/factories/customer.factory';

describe('ListCustomersUseCase', () => {
  let module: TestingModule;
  let listCustomersUseCase: ListCustomersUseCase;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideModule(EventsModule)
      .useModule(MockEventsModule)
      .compile();

    listCustomersUseCase = module.get<ListCustomersUseCase>(
      ListCustomersUseCase,
    );
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should list all customers', async () => {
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

      const customer1 = await createCustomer({
        data: {
          organizationId: organization.id,
          name: 'Customer 1',
          createdByMemberId: member.id,
        },
      });

      const customer2 = await createCustomer({
        data: {
          organizationId: organization.id,
          name: 'Customer 2',
          createdByMemberId: member.id,
        },
      });

      const result = await listCustomersUseCase.execute({
        organizationId: organization.id,
        userId: user.id,
      });

      expect(result.total).toBe(2);
      expect(result.data).toHaveLength(2);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
      expect(result.totalPages).toBe(1);
      expect(result.data.map((c) => c.id)).toContain(customer1.id);
      expect(result.data.map((c) => c.id)).toContain(customer2.id);
    });

    it('should paginate results', async () => {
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

      // Create 5 customers
      for (let i = 1; i <= 5; i++) {
        await createCustomer({
          data: {
            organizationId: organization.id,
            name: `Customer ${i}`,
            createdByMemberId: member.id,
          },
        });
      }

      const page1 = await listCustomersUseCase.execute({
        organizationId: organization.id,
        userId: user.id,
        page: 1,
        limit: 2,
      });

      expect(page1.total).toBe(5);
      expect(page1.data).toHaveLength(2);
      expect(page1.page).toBe(1);
      expect(page1.limit).toBe(2);
      expect(page1.totalPages).toBe(3);

      const page2 = await listCustomersUseCase.execute({
        organizationId: organization.id,
        userId: user.id,
        page: 2,
        limit: 2,
      });

      expect(page2.total).toBe(5);
      expect(page2.data).toHaveLength(2);
      expect(page2.page).toBe(2);
    });

    it('should filter by isActive', async () => {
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
          name: 'Active Customer',
          isActive: true,
          createdByMemberId: member.id,
        },
      });

      await createCustomer({
        data: {
          organizationId: organization.id,
          name: 'Inactive Customer',
          isActive: false,
          createdByMemberId: member.id,
        },
      });

      const activeResult = await listCustomersUseCase.execute({
        organizationId: organization.id,
        userId: user.id,
        isActive: true,
      });

      expect(activeResult.total).toBe(1);
      expect(activeResult.data[0].isActive).toBe(true);

      const inactiveResult = await listCustomersUseCase.execute({
        organizationId: organization.id,
        userId: user.id,
        isActive: false,
      });

      expect(inactiveResult.total).toBe(1);
      expect(inactiveResult.data[0].isActive).toBe(false);
    });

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

      const result = await listCustomersUseCase.execute({
        organizationId: organization.id,
        userId: user.id,
        search: 'John',
      });

      expect(result.total).toBe(1);
      expect(result.data[0].name).toBe('John Doe');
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

      const result = await listCustomersUseCase.execute({
        organizationId: organization.id,
        userId: user.id,
        search: 'john@example.com',
      });

      expect(result.total).toBe(1);
      expect(result.data[0].email).toBe('john@example.com');
    });

    it('should sort by name ASC', async () => {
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
          name: 'Zebra',
          createdByMemberId: member.id,
        },
      });

      await createCustomer({
        data: {
          organizationId: organization.id,
          name: 'Alpha',
          createdByMemberId: member.id,
        },
      });

      const result = await listCustomersUseCase.execute({
        organizationId: organization.id,
        userId: user.id,
        sortBy: 'name',
        sortOrder: 'ASC',
      });

      expect(result.data[0].name).toBe('Alpha');
      expect(result.data[1].name).toBe('Zebra');
    });

    it('should sort by createdAt DESC', async () => {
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

      const customer1 = await createCustomer({
        data: {
          organizationId: organization.id,
          name: 'First Customer',
          createdByMemberId: member.id,
        },
      });

      // Wait a bit to ensure different timestamps
      await new Promise((resolve) => setTimeout(resolve, 10));

      const customer2 = await createCustomer({
        data: {
          organizationId: organization.id,
          name: 'Second Customer',
          createdByMemberId: member.id,
        },
      });

      const result = await listCustomersUseCase.execute({
        organizationId: organization.id,
        userId: user.id,
        sortBy: 'createdAt',
        sortOrder: 'DESC',
      });

      expect(result.data[0].id).toBe(customer2.id);
      expect(result.data[1].id).toBe(customer1.id);
    });

    it('should return empty list when no customers exist', async () => {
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

      const result = await listCustomersUseCase.execute({
        organizationId: organization.id,
        userId: user.id,
      });

      expect(result.total).toBe(0);
      expect(result.data).toHaveLength(0);
      expect(result.totalPages).toBe(0);
    });
  });
});

