import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { GetCurrentMemberUseCase } from '../get-current-member.useCase';
import { LexorankService } from '../../services/lexorank.service';
import { CreateServiceFlowStepUseCase } from './create-service-flow-step.useCase';
import { Sequelize } from 'sequelize-typescript';
import ServiceFlowStep from '../../../../../../database/models/service-flow-step.model';
import { createOrganizationWithCustomerProduct } from '../../../../../../../tests/factories/organizationWithCustomerProduct.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { NotFoundException } from '@nestjs/common';
import { createServiceFlow } from '../../../../../../../tests/factories/service-flow.factory';
import { randomUUID } from 'node:crypto';

describe('CreateServiceFlowStepUseCase', () => {
  let module: TestingModule;
  let createServiceFlowStepUseCase: CreateServiceFlowStepUseCase;
  let sequelize: Sequelize;
  let serviceFlowStepModel: typeof ServiceFlowStep;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        CreateServiceFlowStepUseCase,
        GetCurrentMemberUseCase,
        LexorankService,
      ],
    })
      .compile();

    createServiceFlowStepUseCase = module.get<CreateServiceFlowStepUseCase>(
      CreateServiceFlowStepUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    serviceFlowStepModel = sequelize.models.ServiceFlowStep as typeof ServiceFlowStep;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should create service flow step with minimal data (name only)', async () => {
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
        serviceFlowId: serviceFlow.id,
        name: 'Test Step',
        createdByUserId: user.id,
      };

      const result = await createServiceFlowStepUseCase.execute(params);

      expect(result).toMatchObject({
        id: expect.any(String),
        serviceFlowId: serviceFlow.id,
        name: 'Test Step',
        description: null,
        lexorank: expect.any(String),
        isActive: true,
      });

      // Verify step was created in database
      const step = await serviceFlowStepModel.findByPk(result.id);
      expect(step).toBeDefined();
      expect(step?.name).toBe('Test Step');
      expect(step?.description).toBeNull();
      expect(step?.isActive).toBe(true);
      expect(step?.createdByMemberId).toBe(member.id);
      expect(step?.lexorank).toBeDefined();
    });

    it('should create service flow step with all fields', async () => {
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
        serviceFlowId: serviceFlow.id,
        name: 'Complete Step',
        description: 'This is a complete step description',
        isActive: false,
        createdByUserId: user.id,
      };

      const result = await createServiceFlowStepUseCase.execute(params);

      expect(result).toMatchObject({
        id: expect.any(String),
        serviceFlowId: serviceFlow.id,
        name: 'Complete Step',
        description: 'This is a complete step description',
        lexorank: expect.any(String),
        isActive: false,
      });

      const step = await serviceFlowStepModel.findByPk(result.id);
      expect(step?.name).toBe('Complete Step');
      expect(step?.description).toBe('This is a complete step description');
      expect(step?.isActive).toBe(false);
    });

    it('should create first step with initial lexorank', async () => {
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
        serviceFlowId: serviceFlow.id,
        name: 'First Step',
        createdByUserId: user.id,
      };

      const result = await createServiceFlowStepUseCase.execute(params);

      expect(result.lexorank).toBeDefined();
      expect(result.lexorank).not.toBe('');

      const step = await serviceFlowStepModel.findByPk(result.id);
      expect(step?.lexorank).toBeDefined();
    });

    it('should create second step with lexorank after first', async () => {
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

      const firstStep = await createServiceFlowStepUseCase.execute({
        organizationId: organization.id,
        serviceFlowId: serviceFlow.id,
        name: 'First Step',
        createdByUserId: user.id,
      });

      const secondStep = await createServiceFlowStepUseCase.execute({
        organizationId: organization.id,
        serviceFlowId: serviceFlow.id,
        name: 'Second Step',
        createdByUserId: user.id,
      });

      expect(secondStep.lexorank).toBeDefined();
      expect(secondStep.lexorank).not.toBe(firstStep.lexorank);

      // Verify ordering
      const steps = await serviceFlowStepModel.findAll({
        where: {
          serviceFlowId: serviceFlow.id,
        },
        order: [['lexorank', 'ASC']],
      });

      expect(steps).toHaveLength(2);
      expect(steps[0].id).toBe(firstStep.id);
      expect(steps[1].id).toBe(secondStep.id);
    });

    it('should default isActive to true when not provided', async () => {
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
        serviceFlowId: serviceFlow.id,
        name: 'Default Active Step',
        createdByUserId: user.id,
      };

      const result = await createServiceFlowStepUseCase.execute(params);

      expect(result.isActive).toBe(true);

      const step = await serviceFlowStepModel.findByPk(result.id);
      expect(step?.isActive).toBe(true);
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

      const params = {
        organizationId: organization.id,
        serviceFlowId: randomUUID(), // Valid UUID format but non-existent
        name: 'Test Step',
        createdByUserId: user.id,
      };

      await expect(createServiceFlowStepUseCase.execute(params)).rejects.toThrow(
        NotFoundException,
      );
      await expect(createServiceFlowStepUseCase.execute(params)).rejects.toThrow(
        'Fluxo de serviço não encontrado',
      );
    });
  });
});

