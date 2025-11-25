import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../../app.module';
import { GetCustomerServiceFlowUseCase } from './get-customer-service-flow.useCase';
import { Sequelize } from 'sequelize-typescript';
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
import { createCustomer } from '../../../../../../../tests/factories/customer.factory';
import { createCustomerServiceFlow } from '../../../../../../../tests/factories/customer-service-flow.factory';
import { createCustomerServiceFlowStep } from '../../../../../../../tests/factories/customer-service-flow-step.factory';
import { createServiceFlowStepDocument } from '../../../../../../../tests/factories/service-flow-step-document.factory';
import { createDocument } from '../../../../../../../tests/factories/document.factory';
import { createDocumentVersion } from '../../../../../../../tests/factories/documentVersion.factory';
import { createStorageFile } from '../../../../../../../tests/factories/storageFile.factory';
import { createCustomerServiceFlowStepDocument } from '../../../../../../../tests/factories/customer-service-flow-step-document.factory';
import { randomUUID } from 'node:crypto';

describe('GetCustomerServiceFlowUseCase', () => {
  let module: TestingModule;
  let getCustomerServiceFlowUseCase: GetCustomerServiceFlowUseCase;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideModule(EventsModule)
      .useModule(MockEventsModule)
      .compile();

    getCustomerServiceFlowUseCase = module.get<GetCustomerServiceFlowUseCase>(
      GetCustomerServiceFlowUseCase,
    );
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should get customer service flow with steps and status', async () => {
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
          createdByMemberId: member.id,
        },
      });

      const serviceFlow = await createServiceFlow({
        data: {
          organizationId: organization.id,
          name: 'Service Flow',
          createdByMemberId: member.id,
        },
      });

      const step1 = await createServiceFlowStep({
        data: {
          serviceFlowId: serviceFlow.id,
          name: 'Step 1',
          lexorank: 'a0',
          createdByMemberId: member.id,
        },
      });

      const step2 = await createServiceFlowStep({
        data: {
          serviceFlowId: serviceFlow.id,
          name: 'Step 2',
          lexorank: 'b0',
          createdByMemberId: member.id,
        },
      });

      const customerServiceFlow = await createCustomerServiceFlow({
        data: {
          customerId: customer.id,
          serviceFlowId: serviceFlow.id,
          name: 'Flow',
          currentStepId: step2.id,
        },
      });

      await createCustomerServiceFlowStep({
        data: {
          customerServiceFlowId: customerServiceFlow.id,
          serviceFlowStepId: step1.id,
        },
      });

      await createCustomerServiceFlowStep({
        data: {
          customerServiceFlowId: customerServiceFlow.id,
          serviceFlowStepId: step2.id,
        },
      });

      const params = {
        organizationId: organization.id,
        customerId: customer.id,
        customerServiceFlowId: customerServiceFlow.id,
        userId: user.id,
      };

      const result = await getCustomerServiceFlowUseCase.execute(params);

      expect(result.id).toBe(customerServiceFlow.id);
      expect(result.serviceFlow.steps).toHaveLength(2);
      expect(result.serviceFlow.steps[0].status).toBe('completed');
      expect(result.serviceFlow.steps[1].status).toBe('current');
    });

    it('should show uploaded documents status', async () => {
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
          createdByMemberId: member.id,
        },
      });

      const serviceFlow = await createServiceFlow({
        data: {
          organizationId: organization.id,
          name: 'Service Flow',
          createdByMemberId: member.id,
        },
      });

      const step1 = await createServiceFlowStep({
        data: {
          serviceFlowId: serviceFlow.id,
          name: 'Step 1',
          lexorank: 'a0',
          createdByMemberId: member.id,
        },
      });

      const doc1 = await createServiceFlowStepDocument({
        data: {
          stepId: step1.id,
          name: 'Document 1',
          isRequired: true,
          createdByMemberId: member.id,
        },
      });

      const customerServiceFlow = await createCustomerServiceFlow({
        data: {
          customerId: customer.id,
          serviceFlowId: serviceFlow.id,
          name: 'Flow',
          currentStepId: step1.id,
        },
      });

      const customerStep = await createCustomerServiceFlowStep({
        data: {
          customerServiceFlowId: customerServiceFlow.id,
          serviceFlowStepId: step1.id,
        },
      });

      const storageFile = await createStorageFile({
        data: {
          organizationId: organization.id,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const version = await createDocumentVersion({
        data: {
          documentId: document.id,
          storageFileId: storageFile.id,
          uploadedByUserId: user.id,
        },
      });

      await createCustomerServiceFlowStepDocument({
        data: {
          customerServiceFlowStepId: customerStep.id,
          serviceFlowStepDocumentId: doc1.id,
          documentId: document.id,
          versionId: version.id,
        },
      });

      const params = {
        organizationId: organization.id,
        customerId: customer.id,
        customerServiceFlowId: customerServiceFlow.id,
        userId: user.id,
      };

      const result = await getCustomerServiceFlowUseCase.execute(params);

      expect(result.serviceFlow.steps[0].documents).toHaveLength(1);
      expect(result.serviceFlow.steps[0].documents[0].isUploaded).toBe(true);
      expect(result.serviceFlow.steps[0].documents[0].uploadedDocumentId).toBe(
        document.id,
      );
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

      const params = {
        organizationId: organization.id,
        customerId: randomUUID(),
        customerServiceFlowId: randomUUID(),
        userId: user.id,
      };

      await expect(
        getCustomerServiceFlowUseCase.execute(params),
      ).rejects.toThrow(NotFoundException);
      await expect(
        getCustomerServiceFlowUseCase.execute(params),
      ).rejects.toThrow('Cliente não encontrado');
    });

    it('should throw NotFoundException when customer service flow does not exist', async () => {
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
          createdByMemberId: member.id,
        },
      });

      const params = {
        organizationId: organization.id,
        customerId: customer.id,
        customerServiceFlowId: randomUUID(),
        userId: user.id,
      };

      await expect(
        getCustomerServiceFlowUseCase.execute(params),
      ).rejects.toThrow(NotFoundException);
      await expect(
        getCustomerServiceFlowUseCase.execute(params),
      ).rejects.toThrow('Contratação de serviço não encontrada');
    });
  });
});

