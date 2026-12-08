import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { AuditService } from '../../../../audit/audit.service';
import { GetCurrentMemberUseCase } from './get-current-member.useCase';
import { CustomerFieldCreatedPublisher } from '../events/customer-field-created.publisher';
import { SecurityAlertService } from '../../../../audit/services/security-alert.service';
import { CreateCustomerFieldUseCase } from './create-customer-field.useCase';
import { Sequelize } from 'sequelize-typescript';
import CustomerField, {
  CustomerFieldType,
} from '../../../../../database/models/customer-field.model';
import { createOrganizationWithCustomerProduct } from '../../../../../../tests/factories/organizationWithCustomerProduct.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';
import {
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { createCustomerField } from '../../../../../../tests/factories/customerField.factory';
import { randomUUID } from 'node:crypto';

describe('CreateCustomerFieldUseCase', () => {
  let module: TestingModule;
  let createCustomerFieldUseCase: CreateCustomerFieldUseCase;
  let sequelize: Sequelize;
  let customerFieldModel: typeof CustomerField;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        CreateCustomerFieldUseCase,
        AuditService,
        GetCurrentMemberUseCase,
        CustomerFieldCreatedPublisher,
        SecurityAlertService,
      ],
    })
      .compile();

    createCustomerFieldUseCase = module.get<CreateCustomerFieldUseCase>(
      CreateCustomerFieldUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    customerFieldModel = sequelize.models.CustomerField as typeof CustomerField;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should create text field', async () => {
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

      const result = await createCustomerFieldUseCase.execute({
        organizationId: organization.id,
        name: 'Full Name',
        key: 'full_name',
        type: CustomerFieldType.TEXT,
        createdByUserId: user.id,
      });

      expect(result).toMatchObject({
        id: expect.any(String),
        organizationId: organization.id,
        name: 'Full Name',
        key: 'full_name',
        type: CustomerFieldType.TEXT,
        isRequired: false,
        defaultValue: null,
        options: null,
        isActive: true,
      });

      const field = await customerFieldModel.findByPk(result.id);
      expect(field).toBeDefined();
      expect(field?.name).toBe('Full Name');
      expect(field?.key).toBe('full_name');
    });

    it('should create select field with options', async () => {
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

      const result = await createCustomerFieldUseCase.execute({
        organizationId: organization.id,
        name: 'Status',
        key: 'status',
        type: CustomerFieldType.SELECT,
        options: ['active', 'inactive', 'pending'],
        createdByUserId: user.id,
      });

      expect(result.type).toBe(CustomerFieldType.SELECT);
      expect(result.options).toEqual(['active', 'inactive', 'pending']);
    });

    it('should create field with all properties', async () => {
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

      const result = await createCustomerFieldUseCase.execute({
        organizationId: organization.id,
        name: 'Birth Date',
        key: 'birth_date',
        type: CustomerFieldType.DATE,
        isRequired: true,
        defaultValue: '1990-01-01',
        validationRules: { min: '1900-01-01', max: '2010-12-31' },
        displayOrder: 5,
        isActive: true,
        createdByUserId: user.id,
      });

      expect(result.isRequired).toBe(true);
      expect(result.defaultValue).toBe('1990-01-01');
      expect(result.displayOrder).toBe(5);
      expect(result.validationRules).toEqual({
        min: '1900-01-01',
        max: '2010-12-31',
      });
    });

  });

  describe('Error Cases', () => {
    it('should throw NotFoundException when organization does not exist', async () => {
      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      await expect(
        createCustomerFieldUseCase.execute({
          organizationId: randomUUID(),
          name: 'Test Field',
          key: 'test_field',
          type: CustomerFieldType.TEXT,
          createdByUserId: user.id,
        }),
      ).rejects.toThrow(NotFoundException);
      await expect(
        createCustomerFieldUseCase.execute({
          organizationId: randomUUID(),
          name: 'Test Field',
          key: 'test_field',
          type: CustomerFieldType.TEXT,
          createdByUserId: user.id,
        }),
      ).rejects.toThrow('Organização não encontrada');
    });

    it('should throw ConflictException when key already exists', async () => {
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

      await createCustomerField({
        data: {
          organizationId: organization.id,
          name: 'Existing Field',
          key: 'existing_key',
          type: CustomerFieldType.TEXT,
          createdByMemberId: member.id,
        },
      });

      await expect(
        createCustomerFieldUseCase.execute({
          organizationId: organization.id,
          name: 'New Field',
          key: 'existing_key',
          type: CustomerFieldType.TEXT,
          createdByUserId: user.id,
        }),
      ).rejects.toThrow(ConflictException);
      await expect(
        createCustomerFieldUseCase.execute({
          organizationId: organization.id,
          name: 'New Field',
          key: 'existing_key',
          type: CustomerFieldType.TEXT,
          createdByUserId: user.id,
        }),
      ).rejects.toThrow('Já existe um campo com esta key nesta organização');
    });

    it('should throw BadRequestException when key format is invalid', async () => {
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
        createCustomerFieldUseCase.execute({
          organizationId: organization.id,
          name: 'Test Field',
          key: 'Invalid Key', // Contains space and uppercase
          type: CustomerFieldType.TEXT,
          createdByUserId: user.id,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when select field has no options', async () => {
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
        createCustomerFieldUseCase.execute({
          organizationId: organization.id,
          name: 'Status',
          key: 'status',
          type: CustomerFieldType.SELECT,
          createdByUserId: user.id,
        }),
      ).rejects.toThrow(BadRequestException);
      await expect(
        createCustomerFieldUseCase.execute({
          organizationId: organization.id,
          name: 'Status',
          key: 'status',
          type: CustomerFieldType.SELECT,
          createdByUserId: user.id,
        }),
      ).rejects.toThrow('Campos do tipo select devem ter pelo menos uma opção');
    });

    it('should throw BadRequestException when non-select field has options', async () => {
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
        createCustomerFieldUseCase.execute({
          organizationId: organization.id,
          name: 'Text Field',
          key: 'text_field',
          type: CustomerFieldType.TEXT,
          options: ['option1', 'option2'],
          createdByUserId: user.id,
        }),
      ).rejects.toThrow(BadRequestException);
      await expect(
        createCustomerFieldUseCase.execute({
          organizationId: organization.id,
          name: 'Text Field',
          key: 'text_field',
          type: CustomerFieldType.TEXT,
          options: ['option1', 'option2'],
          createdByUserId: user.id,
        }),
      ).rejects.toThrow('Opções só são permitidas para campos do tipo select');
    });
  });
});

