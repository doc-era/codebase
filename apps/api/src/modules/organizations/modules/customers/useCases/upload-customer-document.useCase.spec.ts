import { TestingModule } from '@nestjs/testing';
import { AmqpConnection } from '@golevelup/nestjs-rabbitmq';
import { randomUUID } from 'node:crypto';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { AuditService } from '../../../../audit/audit.service';
import { SecurityAlertService } from '../../../../audit/services/security-alert.service';
import { CreateDocumentUseCase } from '../../documents/useCases/documents/create-document.useCase';
import { DocumentVersionCreatedPublisher } from '../../documents/events/documentVersionCreated.publisher';
import { DocumentCreatedPublisher } from '../../documents/events/documentCreated.publisher';
import { RecalculateDocumentDepartmentsPublisher } from '../../documents/events/recalculate-document-departments.publisher';
import { GetCurrentMemberUseCase } from './get-current-member.useCase';
import { CreateCustomerDocumentLinkUseCase } from './create-customer-document-link.useCase';
import { UploadCustomerDocumentUseCase } from './upload-customer-document.useCase';
import { CustomerDocumentLinkedPublisher } from '../events/customer-document-linked.publisher';
import Document from '../../../../../database/models/document.model';
import CustomerDocument from '../../../../../database/models/customer-document.model';
import { createOrganizationWithCustomerProduct } from '../../../../../../tests/factories/organizationWithCustomerProduct.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { createCustomer } from '../../../../../../tests/factories/customer.factory';
import { createServiceFlow } from '../../../../../../tests/factories/service-flow.factory';
import { createCustomerServiceFlow } from '../../../../../../tests/factories/customer-service-flow.factory';
import { createDocumentFolder } from '../../../../../../tests/factories/documentFolder.factory';
import { createStorageFile } from '../../../../../../tests/factories/storageFile.factory';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';

describe('UploadCustomerDocumentUseCase', () => {
  let module: TestingModule;
  let useCase: UploadCustomerDocumentUseCase;
  let createLinkUseCase: CreateCustomerDocumentLinkUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        UploadCustomerDocumentUseCase,
        CreateCustomerDocumentLinkUseCase,
        CreateDocumentUseCase,
        DocumentVersionCreatedPublisher,
        DocumentCreatedPublisher,
        RecalculateDocumentDepartmentsPublisher,
        GetCurrentMemberUseCase,
        CustomerDocumentLinkedPublisher,
        AuditService,
        SecurityAlertService,
      ],
    }).compile();

    useCase = module.get(UploadCustomerDocumentUseCase);
    createLinkUseCase = module.get(CreateCustomerDocumentLinkUseCase);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await module.close();
  });

  const setup = async () => {
    const organization = await createOrganizationWithCustomerProduct({
      data: { name: generateUniqueOrgName() },
    });
    const user = await createUser({
      data: { email: generateUniqueEmail('upload') },
    });
    const member = await createOrganizationMember({
      data: { organizationId: organization.id, userId: user.id },
    });
    const clientFolder = await createDocumentFolder({
      data: {
        organizationId: organization.id,
        name: `Cliente ${randomUUID()}`,
        createdByUserId: user.id,
      },
    });
    const customer = await createCustomer({
      data: {
        organizationId: organization.id,
        name: 'Cliente Upload',
        createdByMemberId: member.id,
        folderId: clientFolder.id,
      },
    });
    const storageFile = await createStorageFile({
      data: { organizationId: organization.id },
    });
    return { organization, user, member, clientFolder, customer, storageFile };
  };

  const linksOf = (customerId: string, documentId: string) =>
    CustomerDocument.findAll({ where: { customerId, documentId } });

  it('uploads into the client folder and links it', async () => {
    const { organization, user, member, clientFolder, customer, storageFile } =
      await setup();

    const result = await useCase.execute({
      organizationId: organization.id,
      customerId: customer.id,
      userId: user.id,
      name: 'Contrato',
      storageFileId: storageFile.id,
      canLinkToCustomer: true,
    });

    expect(result.folderId).toBe(clientFolder.id);
    expect(result.versionId).toEqual(expect.any(String));

    const document = await Document.findByPk(result.id);
    expect(document?.folderId).toBe(clientFolder.id);
    expect(document?.organizationId).toBe(organization.id);

    const links = await linksOf(customer.id, result.id);
    expect(links).toHaveLength(1);
    expect(links[0].linkedByMemberId).toBe(member.id);

    const publish = module.get(AmqpConnection).publish as jest.Mock;
    expect(
      publish.mock.calls.some(
        ([, routingKey, message]) =>
          routingKey === 'customer.document.linked' &&
          message.documentId === result.id &&
          message.customerId === customer.id,
      ),
    ).toBe(true);
  });

  it('uploads into the service folder when customerServiceFlowId is given', async () => {
    const { organization, user, member, customer, storageFile } = await setup();
    const serviceFolder = await createDocumentFolder({
      data: {
        organizationId: organization.id,
        name: `Serviço ${randomUUID()}`,
        createdByUserId: user.id,
      },
    });
    const serviceFlow = await createServiceFlow({
      data: {
        organizationId: organization.id,
        name: 'Fluxo',
        createdByMemberId: member.id,
      },
    });
    const customerServiceFlow = await createCustomerServiceFlow({
      data: {
        customerId: customer.id,
        serviceFlowId: serviceFlow.id,
        name: 'Serviço',
        folderId: serviceFolder.id,
      },
    });

    const result = await useCase.execute({
      organizationId: organization.id,
      customerId: customer.id,
      userId: user.id,
      name: 'Procuração',
      storageFileId: storageFile.id,
      canLinkToCustomer: true,
      customerServiceFlowId: customerServiceFlow.id,
    });

    expect(result.folderId).toBe(serviceFolder.id);
    expect((await Document.findByPk(result.id))?.folderId).toBe(
      serviceFolder.id,
    );
    expect(await linksOf(customer.id, result.id)).toHaveLength(1);
  });

  it('falls back to the given folderId when the client folder is trashed', async () => {
    const { organization, user, clientFolder, customer, storageFile } =
      await setup();
    await clientFolder.update({ deletedAt: new Date() });
    const otherFolder = await createDocumentFolder({
      data: {
        organizationId: organization.id,
        name: `Outra ${randomUUID()}`,
        createdByUserId: user.id,
      },
    });

    const result = await useCase.execute({
      organizationId: organization.id,
      customerId: customer.id,
      userId: user.id,
      name: 'RG',
      storageFileId: storageFile.id,
      canLinkToCustomer: true,
      folderId: otherFolder.id,
    });

    expect(result.folderId).toBe(otherFolder.id);
    expect(await linksOf(customer.id, result.id)).toHaveLength(1);
  });

  it('rejects without any folder', async () => {
    const { organization, user, member, storageFile } = await setup();
    const customerWithoutFolder = await createCustomer({
      data: {
        organizationId: organization.id,
        name: 'Sem pasta',
        createdByMemberId: member.id,
      },
    });

    await expect(
      useCase.execute({
        organizationId: organization.id,
        customerId: customerWithoutFolder.id,
        userId: user.id,
        name: 'Sem pasta',
        storageFileId: storageFile.id,
        canLinkToCustomer: true,
      }),
    ).rejects.toMatchObject({
      status: 400,
      code: 'errors.customers.selectFolder',
    });
  });

  it('rejects a folderId from another organization', async () => {
    const { organization, user, member, storageFile } = await setup();
    const other = await setup();
    const customerWithoutFolder = await createCustomer({
      data: {
        organizationId: organization.id,
        name: 'Sem pasta',
        createdByMemberId: member.id,
      },
    });

    await expect(
      useCase.execute({
        organizationId: organization.id,
        customerId: customerWithoutFolder.id,
        userId: user.id,
        name: 'Pasta de outra org',
        storageFileId: storageFile.id,
        canLinkToCustomer: true,
        folderId: other.clientFolder.id,
      }),
    ).rejects.toMatchObject({
      status: 404,
      code: 'errors.documents.folderNotFound',
    });
  });

  it('rejects a customer from another organization', async () => {
    const { organization, user, storageFile } = await setup();
    const other = await setup();

    await expect(
      useCase.execute({
        organizationId: organization.id,
        customerId: other.customer.id,
        userId: user.id,
        name: 'Cliente de outra org',
        storageFileId: storageFile.id,
        canLinkToCustomer: true,
      }),
    ).rejects.toMatchObject({
      status: 404,
      code: 'errors.customers.notFound',
    });
  });

  it('rejects a service flow from another customer', async () => {
    const { organization, user, member, customer, storageFile } = await setup();
    const otherCustomer = await createCustomer({
      data: {
        organizationId: organization.id,
        name: 'Outro cliente',
        createdByMemberId: member.id,
      },
    });
    const serviceFlow = await createServiceFlow({
      data: {
        organizationId: organization.id,
        name: 'Fluxo',
        createdByMemberId: member.id,
      },
    });
    const otherFlow = await createCustomerServiceFlow({
      data: {
        customerId: otherCustomer.id,
        serviceFlowId: serviceFlow.id,
        name: 'Serviço de outro',
      },
    });

    await expect(
      useCase.execute({
        organizationId: organization.id,
        customerId: customer.id,
        userId: user.id,
        name: 'Fluxo alheio',
        storageFileId: storageFile.id,
        canLinkToCustomer: true,
        customerServiceFlowId: otherFlow.id,
      }),
    ).rejects.toMatchObject({
      status: 404,
      code: 'errors.customers.serviceFlowNotFound',
    });
  });

  describe('without customers.link_documents', () => {
    it('refuses a client-page upload', async () => {
      const { organization, user, customer, storageFile } = await setup();
      const name = `Sem vínculo ${randomUUID()}`;

      await expect(
        useCase.execute({
          organizationId: organization.id,
          customerId: customer.id,
          userId: user.id,
          name,
          storageFileId: storageFile.id,
          canLinkToCustomer: false,
        }),
      ).rejects.toMatchObject({
        status: 403,
        code: 'errors.customers.noPermissionLinkDocuments',
      });
      expect(
        await Document.count({
          where: { organizationId: organization.id, name },
        }),
      ).toBe(0);
    });

    it('creates a service-step upload in the service folder without linking it to the client', async () => {
      const { organization, user, member, customer, storageFile } =
        await setup();
      const serviceFolder = await createDocumentFolder({
        data: {
          organizationId: organization.id,
          name: `Serviço ${randomUUID()}`,
          createdByUserId: user.id,
        },
      });
      const serviceFlow = await createServiceFlow({
        data: {
          organizationId: organization.id,
          name: 'Fluxo',
          createdByMemberId: member.id,
        },
      });
      const customerServiceFlow = await createCustomerServiceFlow({
        data: {
          customerId: customer.id,
          serviceFlowId: serviceFlow.id,
          name: 'Serviço',
          folderId: serviceFolder.id,
        },
      });

      const result = await useCase.execute({
        organizationId: organization.id,
        customerId: customer.id,
        userId: user.id,
        name: 'Procuração',
        storageFileId: storageFile.id,
        customerServiceFlowId: customerServiceFlow.id,
        canLinkToCustomer: false,
      });

      expect(result.folderId).toBe(serviceFolder.id);
      expect((await Document.findByPk(result.id))?.folderId).toBe(
        serviceFolder.id,
      );
      expect(await linksOf(customer.id, result.id)).toHaveLength(0);
    });
  });

  it('rolls back the document when linking fails', async () => {
    const { organization, user, customer, storageFile } = await setup();
    const name = `Rollback ${randomUUID()}`;
    jest
      .spyOn(createLinkUseCase, 'execute')
      .mockRejectedValueOnce(new Error('link failed'));

    await expect(
      useCase.execute({
        organizationId: organization.id,
        customerId: customer.id,
        userId: user.id,
        name,
        storageFileId: storageFile.id,
        canLinkToCustomer: true,
      }),
    ).rejects.toThrow('link failed');

    expect(
      await Document.count({
        where: { organizationId: organization.id, name },
      }),
    ).toBe(0);
  });
});
