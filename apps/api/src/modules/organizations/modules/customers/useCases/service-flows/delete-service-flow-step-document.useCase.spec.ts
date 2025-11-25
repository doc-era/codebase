import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../../../../../../app.module';
import { DeleteServiceFlowStepDocumentUseCase } from './delete-service-flow-step-document.useCase';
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

describe('DeleteServiceFlowStepDocumentUseCase', () => {
  let module: TestingModule;
  let deleteServiceFlowStepDocumentUseCase: DeleteServiceFlowStepDocumentUseCase;
  let sequelize: Sequelize;
  let serviceFlowStepDocumentModel: typeof ServiceFlowStepDocument;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideModule(EventsModule)
      .useModule(MockEventsModule)
      .compile();

    deleteServiceFlowStepDocumentUseCase = module.get<
      DeleteServiceFlowStepDocumentUseCase
    >(DeleteServiceFlowStepDocumentUseCase);
    sequelize = module.get<Sequelize>(Sequelize);
    serviceFlowStepDocumentModel =
      sequelize.models.ServiceFlowStepDocument as typeof ServiceFlowStepDocument;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should delete document', async () => {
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
          isRequired: true,
          createdByMemberId: member.id,
        },
      });

      await deleteServiceFlowStepDocumentUseCase.execute({
        organizationId: organization.id,
        serviceFlowId: serviceFlow.id,
        stepId: step.id,
        documentId: document.id,
        deletedByUserId: user.id,
      });

      const deletedDoc = await serviceFlowStepDocumentModel.findByPk(
        document.id,
      );
      expect(deletedDoc).toBeNull();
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
        deleteServiceFlowStepDocumentUseCase.execute({
          organizationId: organization.id,
          serviceFlowId: serviceFlow.id,
          stepId: step.id,
          documentId: randomUUID(),
          deletedByUserId: user.id,
        }),
      ).rejects.toThrow(NotFoundException);
      await expect(
        deleteServiceFlowStepDocumentUseCase.execute({
          organizationId: organization.id,
          serviceFlowId: serviceFlow.id,
          stepId: step.id,
          documentId: randomUUID(),
          deletedByUserId: user.id,
        }),
      ).rejects.toThrow('Documento não encontrado');
    });
  });
});

