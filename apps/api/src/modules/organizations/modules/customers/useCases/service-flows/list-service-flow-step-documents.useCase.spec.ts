import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../../app.module';
import { ListServiceFlowStepDocumentsUseCase } from './list-service-flow-step-documents.useCase';
import { createOrganizationWithCustomerProduct } from '../../../../../../../tests/factories/organizationWithCustomerProduct.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { NotFoundException } from '@nestjs/common';
import { MockEventsModule } from '../../../../../../../tests/mocks/events.mockModule';
import { EventsModule } from '../../../../../events/events.module';
import { createServiceFlow } from '../../../../../../../tests/factories/service-flow.factory';
import { createServiceFlowStep } from '../../../../../../../tests/factories/service-flow-step.factory';
import { createServiceFlowStepDocument } from '../../../../../../../tests/factories/service-flow-step-document.factory';
import { randomUUID } from 'node:crypto';

describe('ListServiceFlowStepDocumentsUseCase', () => {
  let module: TestingModule;
  let listServiceFlowStepDocumentsUseCase: ListServiceFlowStepDocumentsUseCase;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideModule(EventsModule)
      .useModule(MockEventsModule)
      .compile();

    listServiceFlowStepDocumentsUseCase = module.get<
      ListServiceFlowStepDocumentsUseCase
    >(ListServiceFlowStepDocumentsUseCase);
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should list all documents for a step', async () => {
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

      const serviceFlow = await createServiceFlow({
        data: {
          organizationId: organization.id,
          name: 'Test Service Flow',
          createdByMemberId: member.id,
        },
      });

      const step = await createServiceFlowStep({
        data: {
          serviceFlowId: serviceFlow.id,
          name: 'Test Step',
          lexorank: 'a0',
          createdByMemberId: member.id,
        },
      });

      const doc1 = await createServiceFlowStepDocument({
        data: {
          stepId: step.id,
          name: 'Document 1',
          isRequired: true,
          createdByMemberId: member.id,
        },
      });

      const doc2 = await createServiceFlowStepDocument({
        data: {
          stepId: step.id,
          name: 'Document 2',
          isRequired: false,
          createdByMemberId: member.id,
        },
      });

      const result = await listServiceFlowStepDocumentsUseCase.execute({
        organizationId: organization.id,
        serviceFlowId: serviceFlow.id,
        stepId: step.id,
        userId: user.id,
      });

      expect(result.data.length).toBeGreaterThanOrEqual(2);
      expect(result.data.map((d) => d.id)).toContain(doc1.id);
      expect(result.data.map((d) => d.id)).toContain(doc2.id);
    });

    it('should return empty array when step has no documents', async () => {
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

      const serviceFlow = await createServiceFlow({
        data: {
          organizationId: organization.id,
          name: 'Test Service Flow',
          createdByMemberId: member.id,
        },
      });

      const step = await createServiceFlowStep({
        data: {
          serviceFlowId: serviceFlow.id,
          name: 'Test Step',
          lexorank: 'a0',
          createdByMemberId: member.id,
        },
      });

      const result = await listServiceFlowStepDocumentsUseCase.execute({
        organizationId: organization.id,
        serviceFlowId: serviceFlow.id,
        stepId: step.id,
        userId: user.id,
      });

      expect(result.data).toHaveLength(0);
    });
  });

  describe('Error Cases', () => {
    it('should throw NotFoundException when step does not exist', async () => {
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

      const serviceFlow = await createServiceFlow({
        data: {
          organizationId: organization.id,
          name: 'Test Service Flow',
          createdByMemberId: member.id,
        },
      });

      await expect(
        listServiceFlowStepDocumentsUseCase.execute({
          organizationId: organization.id,
          serviceFlowId: serviceFlow.id,
          stepId: randomUUID(),
          userId: user.id,
        }),
      ).rejects.toThrow(NotFoundException);
      await expect(
        listServiceFlowStepDocumentsUseCase.execute({
          organizationId: organization.id,
          serviceFlowId: serviceFlow.id,
          stepId: randomUUID(),
          userId: user.id,
        }),
      ).rejects.toThrow('Passo não encontrado');
    });
  });
});

