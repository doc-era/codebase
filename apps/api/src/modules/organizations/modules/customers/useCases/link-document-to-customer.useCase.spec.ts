import { TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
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
import { createDocument } from '../../../../../../tests/factories/document.factory';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';

describe('LinkDocumentToCustomerUseCase', () => {
  let module: TestingModule;
  let useCase: LinkDocumentToCustomerUseCase;
  let checkDocumentAccessUseCase: CheckDocumentAccessUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        LinkDocumentToCustomerUseCase,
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

  it('throws ConflictException when the document is already linked', async () => {
    const { params } = await setup();
    await useCase.execute(params);

    await expect(useCase.execute(params)).rejects.toThrow(ConflictException);
  });

  it('throws NotFoundException without access to the document', async () => {
    const { params } = await setup();
    jest
      .spyOn(checkDocumentAccessUseCase, 'execute')
      .mockResolvedValue({ hasAccess: false });

    await expect(useCase.execute(params)).rejects.toThrow(NotFoundException);
    expect(
      await CustomerDocument.count({
        where: { customerId: params.customerId },
      }),
    ).toBe(0);
  });
});
