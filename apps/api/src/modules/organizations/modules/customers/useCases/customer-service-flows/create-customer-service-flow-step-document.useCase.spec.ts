import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { GetCurrentMemberUseCase } from '../get-current-member.useCase';
import { CreateCustomerServiceFlowStepDocumentUseCase } from './create-customer-service-flow-step-document.useCase';
import { CheckDocumentAccessUseCase } from '../../../documents/useCases/check-document-access.useCase';
import { Sequelize } from 'sequelize-typescript';
import CustomerServiceFlowStepDocument from '../../../../../../database/models/customer-service-flow-step-document.model';
import { createOrganizationWithCustomerProduct } from '../../../../../../../tests/factories/organizationWithCustomerProduct.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { NotFoundException, ConflictException } from '@nestjs/common';
import { createServiceFlow } from '../../../../../../../tests/factories/service-flow.factory';
import { createServiceFlowStep } from '../../../../../../../tests/factories/service-flow-step.factory';
import { createServiceFlowStepDocument } from '../../../../../../../tests/factories/service-flow-step-document.factory';
import { createCustomer } from '../../../../../../../tests/factories/customer.factory';
import { createCustomerServiceFlow } from '../../../../../../../tests/factories/customer-service-flow.factory';
import { createCustomerServiceFlowStep } from '../../../../../../../tests/factories/customer-service-flow-step.factory';
import { createDocument } from '../../../../../../../tests/factories/document.factory';
import { createDocumentVersion } from '../../../../../../../tests/factories/documentVersion.factory';
import { createStorageFile } from '../../../../../../../tests/factories/storageFile.factory';
import { randomUUID } from 'node:crypto';
import CustomerDocument from '../../../../../../database/models/customer-document.model';
import { CreateCustomerDocumentLinkUseCase } from '../create-customer-document-link.useCase';
import { CustomerDocumentLinkedPublisher } from '../../events/customer-document-linked.publisher';
import { AuditService } from '../../../../../audit/audit.service';
import { SecurityAlertService } from '../../../../../audit/services/security-alert.service';

describe('CreateCustomerServiceFlowStepDocumentUseCase', () => {
  let module: TestingModule;
  let createCustomerServiceFlowStepDocumentUseCase: CreateCustomerServiceFlowStepDocumentUseCase;
  let checkDocumentAccessUseCase: CheckDocumentAccessUseCase;
  let sequelize: Sequelize;
  let customerServiceFlowStepDocumentModel: typeof CustomerServiceFlowStepDocument;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        CreateCustomerServiceFlowStepDocumentUseCase,
        CheckDocumentAccessUseCase,
        GetCurrentMemberUseCase,
        CreateCustomerDocumentLinkUseCase,
        CustomerDocumentLinkedPublisher,
        AuditService,
        SecurityAlertService,
      ],
    }).compile();

    createCustomerServiceFlowStepDocumentUseCase =
      module.get<CreateCustomerServiceFlowStepDocumentUseCase>(
        CreateCustomerServiceFlowStepDocumentUseCase,
      );
    checkDocumentAccessUseCase = module.get<CheckDocumentAccessUseCase>(
      CheckDocumentAccessUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    customerServiceFlowStepDocumentModel = sequelize.models
      .CustomerServiceFlowStepDocument as typeof CustomerServiceFlowStepDocument;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should link document to customer service flow step', async () => {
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

      await createCustomerServiceFlowStep({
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

      // Mock CheckDocumentAccessUseCase
      jest.spyOn(checkDocumentAccessUseCase, 'execute').mockResolvedValue({
        hasAccess: true,
        reason: 'Access granted',
      });

      const params = {
        organizationId: organization.id,
        customerId: customer.id,
        customerServiceFlowId: customerServiceFlow.id,
        stepId: step1.id,
        serviceFlowStepDocumentId: doc1.id,
        documentId: document.id,
        versionId: version.id,
        userId: user.id,
      };

      const result =
        await createCustomerServiceFlowStepDocumentUseCase.execute(params);

      expect(result.documentId).toBe(document.id);
      expect(result.versionId).toBe(version.id);
      expect(result.serviceFlowStepDocumentId).toBe(doc1.id);

      // Verify link was created
      const link = await customerServiceFlowStepDocumentModel.findByPk(
        result.id,
      );
      expect(link).toBeDefined();
      expect(link?.documentId).toBe(document.id);
    });
  });

  describe('client link', () => {
    const setup = async () => {
      const organization = await createOrganizationWithCustomerProduct({
        data: { name: generateUniqueOrgName() },
      });
      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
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
      const step = await createServiceFlowStep({
        data: {
          serviceFlowId: serviceFlow.id,
          name: 'Step 1',
          lexorank: 'a0',
          createdByMemberId: member.id,
        },
      });
      const stepDocument = await createServiceFlowStepDocument({
        data: {
          stepId: step.id,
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
          currentStepId: step.id,
        },
      });
      await createCustomerServiceFlowStep({
        data: {
          customerServiceFlowId: customerServiceFlow.id,
          serviceFlowStepId: step.id,
        },
      });
      const storageFile = await createStorageFile({
        data: { organizationId: organization.id },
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
      jest.spyOn(checkDocumentAccessUseCase, 'execute').mockResolvedValue({
        hasAccess: true,
        reason: 'Access granted',
      });
      return {
        member,
        customer,
        document,
        params: {
          organizationId: organization.id,
          customerId: customer.id,
          customerServiceFlowId: customerServiceFlow.id,
          stepId: step.id,
          serviceFlowStepDocumentId: stepDocument.id,
          documentId: document.id,
          versionId: version.id,
          userId: user.id,
        },
      };
    };

    it('also links the document to the client', async () => {
      const { member, customer, document, params } = await setup();

      await createCustomerServiceFlowStepDocumentUseCase.execute(params);

      const links = await CustomerDocument.findAll({
        where: { customerId: customer.id, documentId: document.id },
      });
      expect(links).toHaveLength(1);
      expect(links[0].linkedByMemberId).toBe(member.id);
    });

    it('does not fail when the document is already linked to the client', async () => {
      const { member, customer, document, params } = await setup();
      await CustomerDocument.create({
        customerId: customer.id,
        documentId: document.id,
        linkedByMemberId: member.id,
      });

      const result =
        await createCustomerServiceFlowStepDocumentUseCase.execute(params);

      expect(result.documentId).toBe(document.id);
      expect(
        await CustomerDocument.count({
          where: { customerId: customer.id, documentId: document.id },
        }),
      ).toBe(1);
    });

    it('rejects a customer from another organization', async () => {
      // Caller is in `other`'s org with `other`'s document, but names a
      // customer and flow from the first org in the URL.
      const { customer, params } = await setup();
      const other = await setup();

      await expect(
        createCustomerServiceFlowStepDocumentUseCase.execute({
          ...params,
          organizationId: other.params.organizationId,
          userId: other.params.userId,
          documentId: other.params.documentId,
          versionId: other.params.versionId,
        }),
      ).rejects.toThrow(NotFoundException);
      expect(
        await CustomerDocument.count({ where: { customerId: customer.id } }),
      ).toBe(0);
    });
  });

  describe('Error Cases', () => {
    it('should throw NotFoundException when customer service flow does not exist', async () => {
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
        stepId: randomUUID(),
        serviceFlowStepDocumentId: randomUUID(),
        documentId: randomUUID(),
        versionId: randomUUID(),
        userId: user.id,
      };

      await expect(
        createCustomerServiceFlowStepDocumentUseCase.execute(params),
      ).rejects.toThrow(NotFoundException);
      await expect(
        createCustomerServiceFlowStepDocumentUseCase.execute(params),
      ).rejects.toThrow('Contratação de serviço não encontrada');
    });

    it('should throw ConflictException when document is already linked', async () => {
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

      // Mock CheckDocumentAccessUseCase
      jest.spyOn(checkDocumentAccessUseCase, 'execute').mockResolvedValue({
        hasAccess: true,
        reason: 'Access granted',
      });

      const { createCustomerServiceFlowStepDocument } = await import(
        '../../../../../../../tests/factories/customer-service-flow-step-document.factory'
      );

      // Create first link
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
        stepId: step1.id,
        serviceFlowStepDocumentId: doc1.id,
        documentId: document.id,
        versionId: version.id,
        userId: user.id,
      };

      await expect(
        createCustomerServiceFlowStepDocumentUseCase.execute(params),
      ).rejects.toThrow(ConflictException);
      await expect(
        createCustomerServiceFlowStepDocumentUseCase.execute(params),
      ).rejects.toThrow('Documento já está vinculado a este step do cliente');
    });
  });
});
