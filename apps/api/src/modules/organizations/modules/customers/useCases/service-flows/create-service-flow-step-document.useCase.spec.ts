import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../../app.module';
import { CreateServiceFlowStepDocumentUseCase } from './create-service-flow-step-document.useCase';
import { Sequelize } from 'sequelize-typescript';
import ServiceFlowStepDocument from '../../../../../../database/models/service-flow-step-document.model';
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
import { randomUUID } from 'node:crypto';

describe('CreateServiceFlowStepDocumentUseCase', () => {
  let module: TestingModule;
  let createServiceFlowStepDocumentUseCase: CreateServiceFlowStepDocumentUseCase;
  let sequelize: Sequelize;
  let serviceFlowStepDocumentModel: typeof ServiceFlowStepDocument;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideModule(EventsModule)
      .useModule(MockEventsModule)
      .compile();

    createServiceFlowStepDocumentUseCase = module.get<
      CreateServiceFlowStepDocumentUseCase
    >(CreateServiceFlowStepDocumentUseCase);
    sequelize = module.get<Sequelize>(Sequelize);
    serviceFlowStepDocumentModel =
      sequelize.models.ServiceFlowStepDocument as typeof ServiceFlowStepDocument;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should create document with minimal data', async () => {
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

      const result = await createServiceFlowStepDocumentUseCase.execute({
        organizationId: organization.id,
        serviceFlowId: serviceFlow.id,
        stepId: step.id,
        name: 'Test Document',
        createdByUserId: user.id,
      });

      expect(result).toMatchObject({
        id: expect.any(String),
        stepId: step.id,
        name: 'Test Document',
        isRequired: false,
      });

      const document = await serviceFlowStepDocumentModel.findByPk(result.id);
      expect(document).toBeDefined();
      expect(document?.name).toBe('Test Document');
      expect(document?.isRequired).toBe(false);
    });

    it('should create required document', async () => {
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

      const result = await createServiceFlowStepDocumentUseCase.execute({
        organizationId: organization.id,
        serviceFlowId: serviceFlow.id,
        stepId: step.id,
        name: 'Required Document',
        isRequired: true,
        createdByUserId: user.id,
      });

      expect(result.isRequired).toBe(true);

      const document = await serviceFlowStepDocumentModel.findByPk(result.id);
      expect(document?.isRequired).toBe(true);
    });

    it('should default isRequired to false when not provided', async () => {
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

      const result = await createServiceFlowStepDocumentUseCase.execute({
        organizationId: organization.id,
        serviceFlowId: serviceFlow.id,
        stepId: step.id,
        name: 'Optional Document',
        createdByUserId: user.id,
      });

      expect(result.isRequired).toBe(false);
    });
  });

  describe('Error Cases', () => {
    it('should throw NotFoundException when service flow does not exist', async () => {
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
        createServiceFlowStepDocumentUseCase.execute({
          organizationId: organization.id,
          serviceFlowId: randomUUID(),
          stepId: randomUUID(),
          name: 'Test Document',
          createdByUserId: user.id,
        }),
      ).rejects.toThrow(NotFoundException);
    });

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
        createServiceFlowStepDocumentUseCase.execute({
          organizationId: organization.id,
          serviceFlowId: serviceFlow.id,
          stepId: randomUUID(),
          name: 'Test Document',
          createdByUserId: user.id,
        }),
      ).rejects.toThrow(NotFoundException);
      await expect(
        createServiceFlowStepDocumentUseCase.execute({
          organizationId: organization.id,
          serviceFlowId: serviceFlow.id,
          stepId: randomUUID(),
          name: 'Test Document',
          createdByUserId: user.id,
        }),
      ).rejects.toThrow('Passo não encontrado');
    });
  });
});

