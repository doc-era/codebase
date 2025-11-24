import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../../app.module';
import { UpdateServiceFlowStepDocumentUseCase } from './update-service-flow-step-document.useCase';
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
import { createServiceFlowStepDocument } from '../../../../../../../tests/factories/service-flow-step-document.factory';
import { randomUUID } from 'node:crypto';

describe('UpdateServiceFlowStepDocumentUseCase', () => {
  let module: TestingModule;
  let updateServiceFlowStepDocumentUseCase: UpdateServiceFlowStepDocumentUseCase;
  let sequelize: Sequelize;
  let serviceFlowStepDocumentModel: typeof ServiceFlowStepDocument;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideModule(EventsModule)
      .useModule(MockEventsModule)
      .compile();

    updateServiceFlowStepDocumentUseCase = module.get<
      UpdateServiceFlowStepDocumentUseCase
    >(UpdateServiceFlowStepDocumentUseCase);
    sequelize = module.get<Sequelize>(Sequelize);
    serviceFlowStepDocumentModel =
      sequelize.models.ServiceFlowStepDocument as typeof ServiceFlowStepDocument;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should update document name', async () => {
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

      const document = await createServiceFlowStepDocument({
        data: {
          stepId: step.id,
          name: 'Old Name',
          isRequired: false,
          createdByMemberId: member.id,
        },
      });

      const result = await updateServiceFlowStepDocumentUseCase.execute({
        organizationId: organization.id,
        serviceFlowId: serviceFlow.id,
        stepId: step.id,
        documentId: document.id,
        name: 'New Name',
        updatedByUserId: user.id,
      });

      expect(result.name).toBe('New Name');
      expect(result.id).toBe(document.id);

      const updatedDoc = await serviceFlowStepDocumentModel.findByPk(
        document.id,
      );
      expect(updatedDoc?.name).toBe('New Name');
    });

    it('should update isRequired field', async () => {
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

      const document = await createServiceFlowStepDocument({
        data: {
          stepId: step.id,
          name: 'Test Document',
          isRequired: false,
          createdByMemberId: member.id,
        },
      });

      const result = await updateServiceFlowStepDocumentUseCase.execute({
        organizationId: organization.id,
        serviceFlowId: serviceFlow.id,
        stepId: step.id,
        documentId: document.id,
        isRequired: true,
        updatedByUserId: user.id,
      });

      expect(result.isRequired).toBe(true);

      const updatedDoc = await serviceFlowStepDocumentModel.findByPk(
        document.id,
      );
      expect(updatedDoc?.isRequired).toBe(true);
    });
  });

  describe('Error Cases', () => {
    it('should throw NotFoundException when document does not exist', async () => {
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

      await expect(
        updateServiceFlowStepDocumentUseCase.execute({
          organizationId: organization.id,
          serviceFlowId: serviceFlow.id,
          stepId: step.id,
          documentId: randomUUID(),
          name: 'New Name',
          updatedByUserId: user.id,
        }),
      ).rejects.toThrow(NotFoundException);
      await expect(
        updateServiceFlowStepDocumentUseCase.execute({
          organizationId: organization.id,
          serviceFlowId: serviceFlow.id,
          stepId: step.id,
          documentId: randomUUID(),
          name: 'New Name',
          updatedByUserId: user.id,
        }),
      ).rejects.toThrow('Documento não encontrado');
    });
  });
});

