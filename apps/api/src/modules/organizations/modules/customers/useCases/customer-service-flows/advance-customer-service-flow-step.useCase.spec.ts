import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../../app.module';
import { AdvanceCustomerServiceFlowStepUseCase } from './advance-customer-service-flow-step.useCase';
import { Sequelize } from 'sequelize-typescript';
import CustomerServiceFlow from '../../../../../../database/models/customer-service-flow.model';
import CustomerServiceFlowStep from '../../../../../../database/models/customer-service-flow-step.model';
import { createOrganizationWithCustomerProduct } from '../../../../../../../tests/factories/organizationWithCustomerProduct.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { MockEventsModule } from '../../../../../../../tests/mocks/events.mockModule';
import { EventsModule } from '../../../../../events/events.module';
import { createServiceFlow } from '../../../../../../../tests/factories/service-flow.factory';
import { createServiceFlowStep } from '../../../../../../../tests/factories/service-flow-step.factory';
import { createServiceFlowStepDependency } from '../../../../../../../tests/factories/service-flow-step-dependency.factory';
import { createServiceFlowStepDocument } from '../../../../../../../tests/factories/service-flow-step-document.factory';
import { createCustomer } from '../../../../../../../tests/factories/customer.factory';
import { createCustomerServiceFlow } from '../../../../../../../tests/factories/customer-service-flow.factory';
import { createCustomerServiceFlowStep } from '../../../../../../../tests/factories/customer-service-flow-step.factory';
import { createDocument } from '../../../../../../../tests/factories/document.factory';
import { createDocumentVersion } from '../../../../../../../tests/factories/documentVersion.factory';
import { createStorageFile } from '../../../../../../../tests/factories/storageFile.factory';
import { createCustomerServiceFlowStepDocument } from '../../../../../../../tests/factories/customer-service-flow-step-document.factory';
import { randomUUID } from 'node:crypto';

describe('AdvanceCustomerServiceFlowStepUseCase', () => {
  let module: TestingModule;
  let advanceCustomerServiceFlowStepUseCase: AdvanceCustomerServiceFlowStepUseCase;
  let sequelize: Sequelize;
  let customerServiceFlowModel: typeof CustomerServiceFlow;
  let customerServiceFlowStepModel: typeof CustomerServiceFlowStep;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideModule(EventsModule)
      .useModule(MockEventsModule)
      .compile();

    advanceCustomerServiceFlowStepUseCase =
      module.get<AdvanceCustomerServiceFlowStepUseCase>(
        AdvanceCustomerServiceFlowStepUseCase,
      );
    sequelize = module.get<Sequelize>(Sequelize);
    customerServiceFlowModel =
      sequelize.models.CustomerServiceFlow as typeof CustomerServiceFlow;
    customerServiceFlowStepModel =
      sequelize.models.CustomerServiceFlowStep as typeof CustomerServiceFlowStep;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should advance to next step when all required documents are uploaded', async () => {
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

      const customerStep1 = await createCustomerServiceFlowStep({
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
          customerServiceFlowStepId: customerStep1.id,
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

      const result =
        await advanceCustomerServiceFlowStepUseCase.execute(params);

      expect(result.currentStepId).toBe(step2.id);

      // Verify next step was created
      const nextStep = await customerServiceFlowStepModel.findOne({
        where: {
          customerServiceFlowId: customerServiceFlow.id,
          serviceFlowStepId: step2.id,
        },
      });
      expect(nextStep).toBeDefined();
    });

    it('should complete flow when no next step available', async () => {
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

      const customerServiceFlow = await createCustomerServiceFlow({
        data: {
          customerId: customer.id,
          serviceFlowId: serviceFlow.id,
          name: 'Flow',
          currentStepId: step1.id,
        },
      });

      await createCustomerServiceFlowStep({
        data: {
          customerServiceFlowId: customerServiceFlow.id,
          serviceFlowStepId: step1.id,
        },
      });

      const params = {
        organizationId: organization.id,
        customerId: customer.id,
        customerServiceFlowId: customerServiceFlow.id,
        userId: user.id,
      };

      const result =
        await advanceCustomerServiceFlowStepUseCase.execute(params);

      expect(result.currentStepId).toBeNull();
    });
  });

  describe('Error Cases', () => {
    it('should throw BadRequestException when required documents are missing', async () => {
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

      await createServiceFlowStepDocument({
        data: {
          stepId: step1.id,
          name: 'Required Document',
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

      await createCustomerServiceFlowStep({
        data: {
          customerServiceFlowId: customerServiceFlow.id,
          serviceFlowStepId: step1.id,
        },
      });

      const params = {
        organizationId: organization.id,
        customerId: customer.id,
        customerServiceFlowId: customerServiceFlow.id,
        userId: user.id,
      };

      await expect(
        advanceCustomerServiceFlowStepUseCase.execute(params),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when flow is already completed', async () => {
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

      const customerServiceFlow = await createCustomerServiceFlow({
        data: {
          customerId: customer.id,
          serviceFlowId: serviceFlow.id,
          name: 'Flow',
          currentStepId: null, // Already completed
        },
      });

      const params = {
        organizationId: organization.id,
        customerId: customer.id,
        customerServiceFlowId: customerServiceFlow.id,
        userId: user.id,
      };

      await expect(
        advanceCustomerServiceFlowStepUseCase.execute(params),
      ).rejects.toThrow(BadRequestException);
      await expect(
        advanceCustomerServiceFlowStepUseCase.execute(params),
      ).rejects.toThrow(
        'Não há step atual para finalizar. O fluxo já foi concluído.',
      );
    });
  });
});

