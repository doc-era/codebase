import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { AuditService } from '../../../../audit/audit.service';
import { GetCurrentMemberUseCase } from './get-current-member.useCase';
import { CustomerFieldValidationService } from '../services/customer-field-validation.service';
import { CustomerCreatedPublisher } from '../events/customer-created.publisher';
import { SecurityAlertService } from '../../../../audit/services/security-alert.service';
import { CreateCustomerUseCase } from './create-customer.useCase';
import { Sequelize } from 'sequelize-typescript';
import Customer from '../../../../../database/models/customer.model';
import { createOrganizationWithCustomerProduct } from '../../../../../../tests/factories/organizationWithCustomerProduct.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';
import { NotFoundException, ConflictException } from '@nestjs/common';
import { createCustomer } from '../../../../../../tests/factories/customer.factory';
import { randomUUID } from 'node:crypto';
import { CreateCustomerDto } from '../dto/create-customer.dto';
import { UpdateCustomerDto } from '../dto/update-customer.dto';
import { validateDto } from '../../../../../../tests/helpers/validation';
import { AmqpConnection } from '@golevelup/nestjs-rabbitmq';
import CustomerSettings from '../../../../../database/models/customer-settings.model';
import DocumentFolder from '../../../../../database/models/document-folder.model';
import { createDocumentFolder } from '../../../../../../tests/factories/documentFolder.factory';
import { CreateFolderUseCase } from '../../documents/useCases/folders/create-folder.useCase';
import { RecalculateFolderDepartmentsPublisher } from '../../documents/events/recalculate-folder-departments.publisher';
import { UniqueFolderCreatorService } from '../services/unique-folder-creator.service';
import { ApplyFolderTemplateUseCase } from './folders/apply-folder-template.useCase';
import { EnsureCustomerFolderUseCase } from './folders/ensure-customer-folder.useCase';

describe('CreateCustomerUseCase', () => {
  let module: TestingModule;
  let createCustomerUseCase: CreateCustomerUseCase;
  let sequelize: Sequelize;
  let customerModel: typeof Customer;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        CreateCustomerUseCase,
        AuditService,
        GetCurrentMemberUseCase,
        CustomerFieldValidationService,
        CustomerCreatedPublisher,
        SecurityAlertService,
        EnsureCustomerFolderUseCase,
        UniqueFolderCreatorService,
        ApplyFolderTemplateUseCase,
        CreateFolderUseCase,
        RecalculateFolderDepartmentsPublisher,
      ],
    }).compile();

    createCustomerUseCase = module.get<CreateCustomerUseCase>(
      CreateCustomerUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    customerModel = sequelize.models.Customer as typeof Customer;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('customer.created event', () => {
    const publishedFor = (organizationId: string) =>
      (module.get(AmqpConnection).publish as jest.Mock).mock.calls.filter(
        ([, routingKey, message]) =>
          routingKey === 'customer.created' &&
          message.organizationId === organizationId,
      );

    const setup = async () => {
      const organization = await createOrganizationWithCustomerProduct({
        data: { name: generateUniqueOrgName() },
      });
      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });
      await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });
      return { organization, user };
    };

    it('is published once the customer is committed', async () => {
      const { organization, user } = await setup();

      await sequelize.transaction(async (transaction) => {
        await createCustomerUseCase.execute(
          {
            organizationId: organization.id,
            name: 'Outbox Customer',
            createdByUserId: user.id,
          },
          transaction,
        );
        // Used to be published here, before the commit
        expect(publishedFor(organization.id)).toEqual([]);
      });

      expect(publishedFor(organization.id)).toHaveLength(1);
    });

    it('is not published when the transaction rolls back', async () => {
      const { organization, user } = await setup();

      await expect(
        sequelize.transaction(async (transaction) => {
          await createCustomerUseCase.execute(
            {
              organizationId: organization.id,
              name: 'Rolled back',
              createdByUserId: user.id,
            },
            transaction,
          );
          throw new Error('later step failed');
        }),
      ).rejects.toThrow('later step failed');

      expect(publishedFor(organization.id)).toEqual([]);
      expect(
        await customerModel.count({
          where: { organizationId: organization.id },
        }),
      ).toBe(0);
    });
  });

  describe('client folders', () => {
    const setup = async (enabled: boolean) => {
      const organization = await createOrganizationWithCustomerProduct({
        data: { name: generateUniqueOrgName() },
      });
      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });
      await createOrganizationMember({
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
      return { organization, user, parent };
    };

    it('creates the client folder when client folders are enabled', async () => {
      const { organization, user, parent } = await setup(true);

      const result = await createCustomerUseCase.execute({
        organizationId: organization.id,
        name: 'Maria Souza',
        createdByUserId: user.id,
      });

      expect(result.folderId).toEqual(expect.any(String));
      const folder = await DocumentFolder.findByPk(result.folderId!);
      expect(folder).toMatchObject({
        organizationId: organization.id,
        parentFolderId: parent.id,
      });
      const customer = await customerModel.findByPk(result.id);
      expect(customer!.folderId).toBe(result.folderId);
    });

    it('creates no folder when disabled', async () => {
      const { organization, user, parent } = await setup(false);

      const result = await createCustomerUseCase.execute({
        organizationId: organization.id,
        name: 'Maria Souza',
        createdByUserId: user.id,
      });

      expect(result.folderId).toBeNull();
      expect(
        await DocumentFolder.count({ where: { parentFolderId: parent.id } }),
      ).toBe(0);
    });
  });

  describe('Success Cases', () => {
    it('should create customer with minimal data (name only)', async () => {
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
        name: 'Test Customer',
        createdByUserId: user.id,
      };

      const result = await createCustomerUseCase.execute(params);

      expect(result).toMatchObject({
        id: expect.any(String),
        organizationId: organization.id,
        name: 'Test Customer',
        email: null,
        phone: null,
        document: null,
        isActive: true,
        metadata: {},
      });

      // Verify customer was created in database
      const customer = await customerModel.findByPk(result.id);
      expect(customer).toBeDefined();
      expect(customer?.name).toBe('Test Customer');
      expect(customer?.email).toBeNull();
      expect(customer?.phone).toBeNull();
      expect(customer?.document).toBeNull();
      expect(customer?.isActive).toBe(true);
      expect(customer?.metadata).toEqual({});
    });

    it('should create customer with all fields', async () => {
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
        name: 'John Doe',
        email: 'john.doe@example.com',
        phone: '+5511999999999',
        document: '12345678900',
        isActive: true,
        metadata: { birthDate: '1990-01-01' },
        createdByUserId: user.id,
      };

      const result = await createCustomerUseCase.execute(params);

      expect(result).toMatchObject({
        id: expect.any(String),
        organizationId: organization.id,
        name: 'John Doe',
        email: 'john.doe@example.com',
        phone: '+5511999999999',
        document: '12345678900',
        isActive: true,
        metadata: { birthDate: '1990-01-01' },
      });

      const customer = await customerModel.findByPk(result.id);
      expect(customer?.name).toBe('John Doe');
      expect(customer?.email).toBe('john.doe@example.com');
      expect(customer?.phone).toBe('+5511999999999');
      expect(customer?.document).toBe('12345678900');
      expect(customer?.metadata).toEqual({ birthDate: '1990-01-01' });
    });

    it('should create customer with inactive status', async () => {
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
        name: 'Inactive Customer',
        isActive: false,
        createdByUserId: user.id,
      };

      const result = await createCustomerUseCase.execute(params);

      expect(result.isActive).toBe(false);

      const customer = await customerModel.findByPk(result.id);
      expect(customer?.isActive).toBe(false);
    });
  });

  describe('Error Cases', () => {
    it('should throw NotFoundException when organization does not exist', async () => {
      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const params = {
        organizationId: randomUUID(), // Valid UUID format but non-existent
        name: 'Test Customer',
        createdByUserId: user.id,
      };

      await expect(createCustomerUseCase.execute(params)).rejects.toThrow(
        NotFoundException,
      );
      await expect(createCustomerUseCase.execute(params)).rejects.toThrow(
        'Organização não encontrada',
      );
    });

    it('should throw ConflictException when email already exists', async () => {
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

      await createCustomer({
        data: {
          organizationId: organization.id,
          name: 'Existing Customer',
          email: 'duplicate@example.com',
          createdByMemberId: member.id,
        },
      });

      const params = {
        organizationId: organization.id,
        name: 'New Customer',
        email: 'duplicate@example.com',
        createdByUserId: user.id,
      };

      await expect(createCustomerUseCase.execute(params)).rejects.toThrow(
        ConflictException,
      );
      await expect(createCustomerUseCase.execute(params)).rejects.toThrow(
        'Já existe um cliente com este email nesta organização',
      );
    });

    it('should throw ConflictException when document already exists', async () => {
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

      await createCustomer({
        data: {
          organizationId: organization.id,
          name: 'Existing Customer',
          document: '12345678900',
          createdByMemberId: member.id,
        },
      });

      const params = {
        organizationId: organization.id,
        name: 'New Customer',
        document: '12345678900',
        createdByUserId: user.id,
      };

      await expect(createCustomerUseCase.execute(params)).rejects.toThrow(
        ConflictException,
      );
      await expect(createCustomerUseCase.execute(params)).rejects.toThrow(
        'Já existe um cliente com este documento nesta organização',
      );
    });
  });

  describe('language', () => {
    const setup = async () => {
      const organization = await createOrganizationWithCustomerProduct({
        data: { name: generateUniqueOrgName() },
      });
      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });
      await createOrganizationMember({
        data: { organizationId: organization.id, userId: user.id },
      });
      return { organization, user };
    };

    it('stores the language, null (organization default) when omitted', async () => {
      const { organization, user } = await setup();
      const withLanguage = await createCustomerUseCase.execute({
        organizationId: organization.id,
        name: 'Cliente EN',
        language: 'en',
        createdByUserId: user.id,
      });
      expect(withLanguage.language).toBe('en');
      expect((await customerModel.findByPk(withLanguage.id))?.language).toBe(
        'en',
      );

      const without = await createCustomerUseCase.execute({
        organizationId: organization.id,
        name: 'Cliente padrão',
        createdByUserId: user.id,
      });
      expect(without.language).toBeNull();
    });

    it('the create/update DTOs accept a locale or null, nothing else', async () => {
      for (const Dto of [CreateCustomerDto, UpdateCustomerDto]) {
        for (const language of ['pt-BR', 'en', null]) {
          const result = await validateDto(Dto as any, {
            name: 'Cliente',
            language,
          });
          expect(result).toEqual({
            ok: true,
            value: expect.objectContaining({ language }),
          });
        }
        for (const language of ['fr', 'pt', '']) {
          expect(
            await validateDto(Dto as any, { name: 'Cliente', language }),
          ).toEqual({ ok: false, keys: ['validation.invalidLanguage'] });
        }
      }
    });
  });
});
