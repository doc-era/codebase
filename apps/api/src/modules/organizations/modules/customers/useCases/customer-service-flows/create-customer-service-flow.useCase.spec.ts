import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { GetCurrentMemberUseCase } from '../get-current-member.useCase';
import { CreateCustomerServiceFlowUseCase } from './create-customer-service-flow.useCase';
import { Sequelize } from 'sequelize-typescript';
import CustomerServiceFlow from '../../../../../../database/models/customer-service-flow.model';
import CustomerServiceFlowStep from '../../../../../../database/models/customer-service-flow-step.model';
import { createOrganizationWithCustomerProduct } from '../../../../../../../tests/factories/organizationWithCustomerProduct.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { NotFoundException } from '@nestjs/common';
import { createServiceFlow } from '../../../../../../../tests/factories/service-flow.factory';
import { createServiceFlowStep } from '../../../../../../../tests/factories/service-flow-step.factory';
import { createServiceFlowStepDependency } from '../../../../../../../tests/factories/service-flow-step-dependency.factory';
import { createCustomer } from '../../../../../../../tests/factories/customer.factory';
import { randomUUID } from 'node:crypto';
import CustomerSettings from '../../../../../../database/models/customer-settings.model';
import DocumentFolder from '../../../../../../database/models/document-folder.model';
import Customer from '../../../../../../database/models/customer.model';
import { createDocumentFolder } from '../../../../../../../tests/factories/documentFolder.factory';
import { CreateFolderUseCase } from '../../../documents/useCases/folders/create-folder.useCase';
import { RecalculateFolderDepartmentsPublisher } from '../../../documents/events/recalculate-folder-departments.publisher';
import { UniqueFolderCreatorService } from '../../services/unique-folder-creator.service';
import { ApplyFolderTemplateUseCase } from '../folders/apply-folder-template.useCase';
import { EnsureCustomerFolderUseCase } from '../folders/ensure-customer-folder.useCase';
import { EnsureServiceFlowFolderUseCase } from '../folders/ensure-service-flow-folder.useCase';

describe('CreateCustomerServiceFlowUseCase', () => {
  let module: TestingModule;
  let createCustomerServiceFlowUseCase: CreateCustomerServiceFlowUseCase;
  let sequelize: Sequelize;
  let customerServiceFlowModel: typeof CustomerServiceFlow;
  let customerServiceFlowStepModel: typeof CustomerServiceFlowStep;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        CreateCustomerServiceFlowUseCase,
        GetCurrentMemberUseCase,
        EnsureCustomerFolderUseCase,
        EnsureServiceFlowFolderUseCase,
        UniqueFolderCreatorService,
        ApplyFolderTemplateUseCase,
        CreateFolderUseCase,
        RecalculateFolderDepartmentsPublisher,
      ],
    }).compile();

    createCustomerServiceFlowUseCase =
      module.get<CreateCustomerServiceFlowUseCase>(
        CreateCustomerServiceFlowUseCase,
      );
    sequelize = module.get<Sequelize>(Sequelize);
    customerServiceFlowModel = sequelize.models
      .CustomerServiceFlow as typeof CustomerServiceFlow;
    customerServiceFlowStepModel = sequelize.models
      .CustomerServiceFlowStep as typeof CustomerServiceFlowStep;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('client folders', () => {
    const setup = async (enabled: boolean) => {
      const organization = await createOrganizationWithCustomerProduct({
        data: { name: generateUniqueOrgName() },
      });
      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });
      const member = await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });
      const parent = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          createdByUserId: user.id,
          name: 'Clientes',
        },
      });
      await CustomerSettings.create({
        organizationId: organization.id,
        clientFoldersEnabled: enabled,
        clientFoldersParentFolderId: parent.id,
      });
      // Client created before the option was on: no folder yet
      const customer = await createCustomer({
        data: {
          organizationId: organization.id,
          name: 'Maria Souza',
          createdByMemberId: member.id,
        },
      });
      const serviceFlow = await createServiceFlow({
        data: {
          organizationId: organization.id,
          name: 'Divórcio',
          createdByMemberId: member.id,
        },
      });
      await createServiceFlowStep({
        data: {
          serviceFlowId: serviceFlow.id,
          name: 'Step 1',
          lexorank: 'a0',
          createdByMemberId: member.id,
        },
      });
      return { organization, user, customer, serviceFlow };
    };

    it('creates the service folder inside the client folder when enabled', async () => {
      const { organization, user, customer, serviceFlow } = await setup(true);

      const result = await createCustomerServiceFlowUseCase.execute({
        organizationId: organization.id,
        customerId: customer.id,
        serviceFlowId: serviceFlow.id,
        userId: user.id,
      });

      const customerRow = await Customer.findByPk(customer.id);
      expect(customerRow!.folderId).toEqual(expect.any(String));
      expect(result.folderId).toEqual(expect.any(String));
      const folder = await DocumentFolder.findByPk(result.folderId!);
      expect(folder!.parentFolderId).toBe(customerRow!.folderId);
    });

    it('creates no folder when disabled', async () => {
      const { organization, user, customer, serviceFlow } = await setup(false);

      const result = await createCustomerServiceFlowUseCase.execute({
        organizationId: organization.id,
        customerId: customer.id,
        serviceFlowId: serviceFlow.id,
        userId: user.id,
      });

      expect(result.folderId).toBeNull();
      expect((await Customer.findByPk(customer.id))!.folderId).toBeNull();
    });
  });

  describe('Success Cases', () => {
    it('should create customer service flow with custom name', async () => {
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
          name: 'Test Service Flow',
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

      const params = {
        organizationId: organization.id,
        customerId: customer.id,
        serviceFlowId: serviceFlow.id,
        name: 'Custom Name',
        userId: user.id,
      };

      const result = await createCustomerServiceFlowUseCase.execute(params);

      expect(result).toMatchObject({
        id: expect.any(String),
        customerId: customer.id,
        serviceFlowId: serviceFlow.id,
        name: 'Custom Name',
        currentStepId: step1.id,
      });

      // Verify customer service flow was created
      const customerServiceFlow = await customerServiceFlowModel.findByPk(
        result.id,
      );
      expect(customerServiceFlow).toBeDefined();
      expect(customerServiceFlow?.name).toBe('Custom Name');
      expect(customerServiceFlow?.currentStepId).toBe(step1.id);

      // Verify first step was created
      const customerStep = await customerServiceFlowStepModel.findOne({
        where: {
          customerServiceFlowId: result.id,
          serviceFlowStepId: step1.id,
        },
      });
      expect(customerStep).toBeDefined();
    });

    it('should create customer service flow with default name when name not provided', async () => {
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
          name: 'John Doe',
          createdByMemberId: member.id,
        },
      });

      const serviceFlow = await createServiceFlow({
        data: {
          organizationId: organization.id,
          name: 'Service Flow Name',
          createdByMemberId: member.id,
        },
      });

      await createServiceFlowStep({
        data: {
          serviceFlowId: serviceFlow.id,
          name: 'Step 1',
          lexorank: 'a0',
          createdByMemberId: member.id,
        },
      });

      const params = {
        organizationId: organization.id,
        customerId: customer.id,
        serviceFlowId: serviceFlow.id,
        userId: user.id,
      };

      const result = await createCustomerServiceFlowUseCase.execute(params);

      expect(result.name).toBe('John Doe - Service Flow Name');
    });

    it('should find first step without dependencies', async () => {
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
          name: 'Test Service Flow',
          createdByMemberId: member.id,
        },
      });

      // Create step 2 first (with dependency)
      await createServiceFlowStep({
        data: {
          serviceFlowId: serviceFlow.id,
          name: 'Step 2',
          lexorank: 'b0',
          createdByMemberId: member.id,
        },
      });

      // Create step 1 after (no dependency)
      const step1 = await createServiceFlowStep({
        data: {
          serviceFlowId: serviceFlow.id,
          name: 'Step 1',
          lexorank: 'a0',
          createdByMemberId: member.id,
        },
      });

      const params = {
        organizationId: organization.id,
        customerId: customer.id,
        serviceFlowId: serviceFlow.id,
        userId: user.id,
      };

      const result = await createCustomerServiceFlowUseCase.execute(params);

      // Should select step1 (no dependencies) even though step2 has higher lexorank
      expect(result.currentStepId).toBe(step1.id);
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

      const params = {
        organizationId: organization.id,
        customerId: randomUUID(),
        serviceFlowId: serviceFlow.id,
        userId: user.id,
      };

      await expect(
        createCustomerServiceFlowUseCase.execute(params),
      ).rejects.toThrow(NotFoundException);
      await expect(
        createCustomerServiceFlowUseCase.execute(params),
      ).rejects.toThrow('Cliente não encontrado');
    });

    it('should throw NotFoundException when service flow does not exist', async () => {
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
        serviceFlowId: randomUUID(),
        userId: user.id,
      };

      await expect(
        createCustomerServiceFlowUseCase.execute(params),
      ).rejects.toThrow(NotFoundException);
      await expect(
        createCustomerServiceFlowUseCase.execute(params),
      ).rejects.toThrow('Fluxo de serviço não encontrado ou inativo');
    });

    it('should throw NotFoundException when service flow has no steps', async () => {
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
          name: 'Test Service Flow',
          createdByMemberId: member.id,
        },
      });

      const params = {
        organizationId: organization.id,
        customerId: customer.id,
        serviceFlowId: serviceFlow.id,
        userId: user.id,
      };

      await expect(
        createCustomerServiceFlowUseCase.execute(params),
      ).rejects.toThrow(NotFoundException);
      await expect(
        createCustomerServiceFlowUseCase.execute(params),
      ).rejects.toThrow('O fluxo de serviço não possui steps configurados');
    });

    it('should throw NotFoundException when all steps have dependencies', async () => {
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
          name: 'Test Service Flow',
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

      // Create dependency: step2 depends on step1
      await createServiceFlowStepDependency({
        data: {
          stepId: step2.id,
          dependsOnStepId: step1.id,
        },
      });

      // Create dependency: step1 depends on step2 (circular)
      await createServiceFlowStepDependency({
        data: {
          stepId: step1.id,
          dependsOnStepId: step2.id,
        },
      });

      const params = {
        organizationId: organization.id,
        customerId: customer.id,
        serviceFlowId: serviceFlow.id,
        userId: user.id,
      };

      await expect(
        createCustomerServiceFlowUseCase.execute(params),
      ).rejects.toThrow(NotFoundException);
      await expect(
        createCustomerServiceFlowUseCase.execute(params),
      ).rejects.toThrow(
        'Não foi possível encontrar um step inicial. Todos os steps possuem dependências.',
      );
    });
  });
});
