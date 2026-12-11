import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { MockEmailModule } from '../../../../../../tests/mocks/email.mockModule';
import { ShareCustomerDocumentUseCase } from './portal/share-customer-document.useCase';
import { AuditService } from '../../../../audit/audit.service';
import { SecurityAlertService } from '../../../../audit/services/security-alert.service';
import { CheckDocumentAccessUseCase } from '../../documents/useCases/check-document-access.useCase';
import { GetCurrentMemberUseCase } from './get-current-member.useCase';
import { CreateCustomerDocumentLinkUseCase } from './create-customer-document-link.useCase';
import { LinkDocumentToCustomerUseCase } from './link-document-to-customer.useCase';
import { CustomerDocumentLinkedPublisher } from '../events/customer-document-linked.publisher';
import CustomerDocument from '../../../../../database/models/customer-document.model';
import { createOrganizationWithCustomerProduct } from '../../../../../../tests/factories/organizationWithCustomerProduct.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { createCustomer } from '../../../../../../tests/factories/customer.factory';
import CustomerSettings from '../../../../../database/models/customer-settings.model';
import { createDocumentVersion } from '../../../../../../tests/factories/documentVersion.factory';
import { createStorageFile } from '../../../../../../tests/factories/storageFile.factory';
import { createDocument } from '../../../../../../tests/factories/document.factory';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';

describe('LinkDocumentToCustomerUseCase', () => {
  let module: TestingModule;
  let useCase: LinkDocumentToCustomerUseCase;
  let checkDocumentAccessUseCase: CheckDocumentAccessUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      imports: [MockEmailModule],
      providers: [
        LinkDocumentToCustomerUseCase,
        ShareCustomerDocumentUseCase,
        CreateCustomerDocumentLinkUseCase,
        CheckDocumentAccessUseCase,
        GetCurrentMemberUseCase,
        CustomerDocumentLinkedPublisher,
        AuditService,
        SecurityAlertService,
      ],
    }).compile();

    useCase = module.get(LinkDocumentToCustomerUseCase);
    checkDocumentAccessUseCase = module.get(CheckDocumentAccessUseCase);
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
      data: { email: generateUniqueEmail('link') },
    });
    const member = await createOrganizationMember({
      data: { organizationId: organization.id, userId: user.id },
    });
    const customer = await createCustomer({
      data: {
        organizationId: organization.id,
        name: 'Cliente',
        createdByMemberId: member.id,
      },
    });
    const document = await createDocument({
      data: {
        organizationId: organization.id,
        name: 'Documento',
        createdByUserId: user.id,
      },
    });
    return {
      member,
      params: {
        organizationId: organization.id,
        customerId: customer.id,
        documentId: document.id,
        linkedByUserId: user.id,
      },
    };
  };

  it('links an accessible document to the customer', async () => {
    const { member, params } = await setup();

    const result = await useCase.execute(params);

    expect(result.customerId).toBe(params.customerId);
    expect(result.documentId).toBe(params.documentId);
    const link = await CustomerDocument.findByPk(result.id);
    expect(link?.linkedByMemberId).toBe(member.id);
  });

  it('shares the document in the portal when visibleInPortal is set', async () => {
    const { params } = await setup();
    await CustomerSettings.create({
      organizationId: params.organizationId,
      clientFoldersEnabled: true,
      portalEnabled: true,
    } as any);
    const storageFile = await createStorageFile({
      data: { organizationId: params.organizationId },
    });
    const version = await createDocumentVersion({
      data: {
        documentId: params.documentId,
        storageFileId: storageFile.id,
        uploadedByUserId: params.linkedByUserId,
      },
    });

    const result = await useCase.execute({ ...params, visibleInPortal: true });

    const link = await CustomerDocument.findByPk(result.id);
    expect(link?.visibleInPortal).toBe(true);
    expect(link?.portalVersionId).toBe(version.id);
  });

  it('rolls the link back when sharing fails (portal disabled)', async () => {
    const { params } = await setup();

    await expect(
      useCase.execute({ ...params, visibleInPortal: true }),
    ).rejects.toThrow('O portal do cliente não está ativo');
    expect(
      await CustomerDocument.count({
        where: { customerId: params.customerId },
      }),
    ).toBe(0);
  });

  it('throws ConflictException when the document is already linked', async () => {
    const { params } = await setup();
    await useCase.execute(params);

    await expect(useCase.execute(params)).rejects.toMatchObject({
      status: 409,
      code: 'errors.customers.documentAlreadyLinked',
    });
  });

  it('throws NotFoundException without access to the document', async () => {
    const { params } = await setup();
    jest
      .spyOn(checkDocumentAccessUseCase, 'execute')
      .mockResolvedValue({ hasAccess: false });

    await expect(useCase.execute(params)).rejects.toMatchObject({
      status: 404,
      code: 'errors.customers.documentNotFoundOrNoAccess',
    });
    expect(
      await CustomerDocument.count({
        where: { customerId: params.customerId },
      }),
    ).toBe(0);
  });
});
