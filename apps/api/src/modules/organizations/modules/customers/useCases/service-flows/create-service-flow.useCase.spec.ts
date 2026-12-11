import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { GetCurrentMemberUseCase } from '../get-current-member.useCase';
import { CreateServiceFlowUseCase } from './create-service-flow.useCase';
import { Sequelize } from 'sequelize-typescript';
import ServiceFlow from '../../../../../../database/models/service-flow.model';
import { createOrganizationWithCustomerProduct } from '../../../../../../../tests/factories/organizationWithCustomerProduct.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

describe('CreateServiceFlowUseCase', () => {
  let module: TestingModule;
  let createServiceFlowUseCase: CreateServiceFlowUseCase;
  let sequelize: Sequelize;
  let serviceFlowModel: typeof ServiceFlow;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [CreateServiceFlowUseCase, GetCurrentMemberUseCase],
    }).compile();

    createServiceFlowUseCase = module.get<CreateServiceFlowUseCase>(
      CreateServiceFlowUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    serviceFlowModel = sequelize.models.ServiceFlow as typeof ServiceFlow;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should create service flow with minimal data (name only)', async () => {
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

      const params = {
        organizationId: organization.id,
        name: 'Test Service Flow',
        createdByUserId: user.id,
      };

      const result = await createServiceFlowUseCase.execute(params);

      expect(result).toMatchObject({
        id: expect.any(String),
        organizationId: organization.id,
        name: 'Test Service Flow',
        description: null,
        isActive: true,
      });

      // Verify service flow was created in database
      const serviceFlow = await serviceFlowModel.findByPk(result.id);
      expect(serviceFlow).toBeDefined();
      expect(serviceFlow?.name).toBe('Test Service Flow');
      expect(serviceFlow?.description).toBeNull();
      expect(serviceFlow?.isActive).toBe(true);
      expect(serviceFlow?.createdByMemberId).toBe(member.id);
    });

    it('stores the normalized folder template', async () => {
      const organization = await createOrganizationWithCustomerProduct({
        data: { name: generateUniqueOrgName() },
      });
      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });
      await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      const result = await createServiceFlowUseCase.execute({
        organizationId: organization.id,
        name: 'Abertura de empresa',
        folderTemplate: ['Contrato social '],
        createdByUserId: user.id,
      });

      expect(result.folderTemplate).toEqual(['Contrato social']);
      const stored = await serviceFlowModel.findByPk(result.id);
      expect(stored?.folderTemplate).toEqual(['Contrato social']);
    });

    it('defaults the folder template to an empty list', async () => {
      const organization = await createOrganizationWithCustomerProduct({
        data: { name: generateUniqueOrgName() },
      });
      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });
      await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      const result = await createServiceFlowUseCase.execute({
        organizationId: organization.id,
        name: 'Sem pastas',
        createdByUserId: user.id,
      });

      expect(result.folderTemplate).toEqual([]);
    });

    it('rejects an invalid folder template and creates nothing', async () => {
      const organization = await createOrganizationWithCustomerProduct({
        data: { name: generateUniqueOrgName() },
      });
      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });
      await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });

      await expect(
        createServiceFlowUseCase.execute({
          organizationId: organization.id,
          name: 'Inválido',
          folderTemplate: ['a/b'],
          createdByUserId: user.id,
        }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.customers.folderTemplate.nameSlash',
      });
      expect(
        await serviceFlowModel.count({
          where: { organizationId: organization.id },
        }),
      ).toBe(0);
    });

    it('should create service flow with all fields', async () => {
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
        name: 'Complete Service Flow',
        description: 'This is a complete service flow description',
        isActive: false,
        createdByUserId: user.id,
      };

      const result = await createServiceFlowUseCase.execute(params);

      expect(result).toMatchObject({
        id: expect.any(String),
        organizationId: organization.id,
        name: 'Complete Service Flow',
        description: 'This is a complete service flow description',
        isActive: false,
      });

      const serviceFlow = await serviceFlowModel.findByPk(result.id);
      expect(serviceFlow?.name).toBe('Complete Service Flow');
      expect(serviceFlow?.description).toBe(
        'This is a complete service flow description',
      );
      expect(serviceFlow?.isActive).toBe(false);
    });

    it('should default isActive to true when not provided', async () => {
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
        name: 'Default Active Flow',
        createdByUserId: user.id,
      };

      const result = await createServiceFlowUseCase.execute(params);

      expect(result.isActive).toBe(true);

      const serviceFlow = await serviceFlowModel.findByPk(result.id);
      expect(serviceFlow?.isActive).toBe(true);
    });
  });

  describe('Error Cases', () => {
    it('should throw NotFoundException when organization does not exist', async () => {
      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const params = {
        organizationId: randomUUID(), // Valid UUID format but non-existent
        name: 'Test Service Flow',
        createdByUserId: user.id,
      };

      await expect(createServiceFlowUseCase.execute(params)).rejects.toThrow(
        NotFoundException,
      );
      await expect(createServiceFlowUseCase.execute(params)).rejects.toThrow(
        'Organização não encontrada',
      );
    });
  });
});
