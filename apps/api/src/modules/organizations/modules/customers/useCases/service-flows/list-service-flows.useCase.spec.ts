import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../../app.module';
import { ListServiceFlowsUseCase } from './list-service-flows.useCase';
import { createOrganizationWithCustomerProduct } from '../../../../../../../tests/factories/organizationWithCustomerProduct.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { MockEventsModule } from '../../../../../../../tests/mocks/events.mockModule';
import { EventsModule } from '../../../../../events/events.module';
import { createServiceFlow } from '../../../../../../../tests/factories/service-flow.factory';

describe('ListServiceFlowsUseCase', () => {
  let module: TestingModule;
  let listServiceFlowsUseCase: ListServiceFlowsUseCase;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideModule(EventsModule)
      .useModule(MockEventsModule)
      .compile();

    listServiceFlowsUseCase = module.get<ListServiceFlowsUseCase>(
      ListServiceFlowsUseCase,
    );
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should list all service flows', async () => {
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

      const flow1 = await createServiceFlow({
        data: {
          organizationId: organization.id,
          name: 'Flow 1',
          createdByMemberId: member.id,
        },
      });

      const flow2 = await createServiceFlow({
        data: {
          organizationId: organization.id,
          name: 'Flow 2',
          createdByMemberId: member.id,
        },
      });

      const result = await listServiceFlowsUseCase.execute({
        organizationId: organization.id,
        userId: user.id,
      });

      expect(result.data.length).toBeGreaterThanOrEqual(2);
      expect(result.data.map((f) => f.id)).toContain(flow1.id);
      expect(result.data.map((f) => f.id)).toContain(flow2.id);
      expect(result.pagination).toMatchObject({
        page: 1,
        limit: 10,
        total: expect.any(Number),
        totalPages: expect.any(Number),
      });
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

      await createServiceFlow({
        data: {
          organizationId: organization.id,
          name: 'Active Flow',
          isActive: true,
          createdByMemberId: member.id,
        },
      });

      await createServiceFlow({
        data: {
          organizationId: organization.id,
          name: 'Inactive Flow',
          isActive: false,
          createdByMemberId: member.id,
        },
      });

      const activeResult = await listServiceFlowsUseCase.execute({
        organizationId: organization.id,
        userId: user.id,
        isActive: true,
      });

      expect(activeResult.data.every((f) => f.isActive === true)).toBe(true);

      const inactiveResult = await listServiceFlowsUseCase.execute({
        organizationId: organization.id,
        userId: user.id,
        isActive: false,
      });

      expect(inactiveResult.data.every((f) => f.isActive === false)).toBe(true);
    });

    it('should search by name', async () => {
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

      await createServiceFlow({
        data: {
          organizationId: organization.id,
          name: 'Alpha Flow',
          createdByMemberId: member.id,
        },
      });

      await createServiceFlow({
        data: {
          organizationId: organization.id,
          name: 'Beta Flow',
          createdByMemberId: member.id,
        },
      });

      const result = await listServiceFlowsUseCase.execute({
        organizationId: organization.id,
        userId: user.id,
        search: 'Alpha',
      });

      expect(result.data.length).toBeGreaterThanOrEqual(1);
      expect(result.data.every((f) => f.name.includes('Alpha'))).toBe(true);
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

      // Create multiple flows
      for (let i = 0; i < 5; i++) {
        await createServiceFlow({
          data: {
            organizationId: organization.id,
            name: `Flow ${i}`,
            createdByMemberId: member.id,
          },
        });
      }

      const page1 = await listServiceFlowsUseCase.execute({
        organizationId: organization.id,
        userId: user.id,
        page: 1,
        limit: 2,
      });

      expect(page1.data.length).toBeLessThanOrEqual(2);
      expect(page1.pagination.page).toBe(1);
      expect(page1.pagination.limit).toBe(2);

      const page2 = await listServiceFlowsUseCase.execute({
        organizationId: organization.id,
        userId: user.id,
        page: 2,
        limit: 2,
      });

      expect(page2.data.length).toBeLessThanOrEqual(2);
      expect(page2.pagination.page).toBe(2);
    });

    it('should sort by createdAt DESC by default', async () => {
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

      const flow1 = await createServiceFlow({
        data: {
          organizationId: organization.id,
          name: 'First Flow',
          createdByMemberId: member.id,
        },
      });

      // Wait a bit to ensure different timestamps
      await new Promise((resolve) => setTimeout(resolve, 10));

      const flow2 = await createServiceFlow({
        data: {
          organizationId: organization.id,
          name: 'Second Flow',
          createdByMemberId: member.id,
        },
      });

      const result = await listServiceFlowsUseCase.execute({
        organizationId: organization.id,
        userId: user.id,
      });

      const flow1Index = result.data.findIndex((f) => f.id === flow1.id);
      const flow2Index = result.data.findIndex((f) => f.id === flow2.id);

      // flow2 should come before flow1 (DESC order)
      expect(flow2Index).toBeLessThan(flow1Index);
    });
  });
});

