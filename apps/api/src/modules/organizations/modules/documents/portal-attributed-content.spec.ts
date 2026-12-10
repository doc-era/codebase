import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../tests/utils/createTestModule';
import { createOrganization } from '../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../tests/factories/organizationMember.factory';
import { createCustomer } from '../../../../../tests/factories/customer.factory';
import { createCustomerAccount } from '../../../../../tests/factories/customerAccount.factory';
import { createDocument } from '../../../../../tests/factories/document.factory';
import { createDocumentFolder } from '../../../../../tests/factories/documentFolder.factory';
import { createDocumentVersion } from '../../../../../tests/factories/documentVersion.factory';
import { createStorageFile } from '../../../../../tests/factories/storageFile.factory';
import { createApprovalPolicy } from '../../../../../tests/factories/approval-policy.factory';
import { createApprovalWorkflow } from '../../../../../tests/factories/approval-workflow.factory';
import {
  createCustomerDocumentRequest,
  createCustomerDocumentRequestFile,
} from '../../../../../tests/factories/customerDocumentRequest.factory';
import { generateUniqueEmail } from '../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../tests/helpers/organization';
import { ListFoldersUseCase } from './useCases/folders/list-folders.useCase';
import { GetFolderTreeUseCase } from './useCases/folders/get-folder-tree.useCase';
import { ListDocumentVersionsUseCase } from './useCases/documents/list-document-versions.useCase';
import { GetRecentActivitiesUseCase } from './useCases/dashboard/get-recent-activities.useCase';
import { GetDocumentWorkflowsUseCase } from '../document-workflows/useCases/workflows/get-document-workflows.useCase';
import { ApprovalWorkflowStatus } from '../../../../database/models/approval-workflow.model';
import CustomerDocumentRequest, {
  CustomerDocumentRequestStatus,
} from '../../../../database/models/customer-document-request.model';
import Document from '../../../../database/models/document.model';
import DocumentFolder from '../../../../database/models/document-folder.model';
import DocumentVersion from '../../../../database/models/document-version.model';
import AuditLog from '../../../../database/models/audit-log.model';
import { AuditService } from '../../../audit/audit.service';
import { SecurityAlertService } from '../../../audit/services/security-alert.service';
import { AuditAction } from '../../../../database/enums/audit-action.enum';

/**
 * Documents, versions and folders a client created through the portal have a
 * customer account as creator instead of a user. Member screens must show
 * them ("<cliente> (portal)") instead of failing.
 */
describe('Portal-attributed documents, versions and folders', () => {
  let module: TestingModule;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        ListFoldersUseCase,
        GetFolderTreeUseCase,
        ListDocumentVersionsUseCase,
        GetRecentActivitiesUseCase,
        GetDocumentWorkflowsUseCase,
        AuditService,
        SecurityAlertService,
      ],
    }).compile();
  });

  afterAll(async () => {
    await module.close();
  });

  const setup = async () => {
    const organization = await createOrganization({
      data: { name: generateUniqueOrgName() },
    });
    const user = await createUser({
      data: {
        email: generateUniqueEmail('member'),
        firstName: 'Maria',
        lastName: 'Silva',
      },
    });
    const member = await createOrganizationMember({
      data: { organizationId: organization.id, userId: user.id },
    });
    const customer = await createCustomer({
      data: {
        organizationId: organization.id,
        name: 'Padaria Pão Quente',
        createdByMemberId: member.id,
      },
    });
    const account = await createCustomerAccount({
      organizationId: organization.id,
      customerId: customer.id,
    });
    const folder = await createDocumentFolder({
      data: {
        organizationId: organization.id,
        name: 'Enviados pelo cliente',
        createdByCustomerAccountId: account.id,
      },
    });
    const document = await createDocument({
      data: {
        organizationId: organization.id,
        folderId: null,
        name: 'Contrato social',
        createdByCustomerAccountId: account.id,
      },
    });
    const file = await createStorageFile({
      data: { organizationId: organization.id, uploadedBy: null },
    });
    const version = await createDocumentVersion({
      data: {
        documentId: document.id,
        storageFileId: file.id,
        uploadedByCustomerAccountId: account.id,
      },
    });
    const customerCreator = {
      type: 'customer',
      id: account.id,
      customerId: customer.id,
      name: 'Padaria Pão Quente (portal)',
    };
    return {
      organization,
      user,
      member,
      customer,
      account,
      folder,
      document,
      version,
      customerCreator,
    };
  };

  describe('creator check constraints', () => {
    it('rejects a document, folder or version with both creators or with none', async () => {
      const { organization, user, account, document } = await setup();
      const file = await createStorageFile({
        data: { organizationId: organization.id, uploadedBy: user.id },
      });

      const base = { organizationId: organization.id, name: 'x' };
      await expect(
        Document.create({
          ...base,
          createdByUserId: user.id,
          createdByCustomerAccountId: account.id,
        } as any),
      ).rejects.toThrow(/documents_creator_one_chk/);
      await expect(Document.create({ ...base } as any)).rejects.toThrow(
        /documents_creator_one_chk/,
      );

      await expect(
        DocumentFolder.create({
          ...base,
          createdByUserId: user.id,
          createdByCustomerAccountId: account.id,
        } as any),
      ).rejects.toThrow(/document_folders_creator_one_chk/);
      await expect(DocumentFolder.create({ ...base } as any)).rejects.toThrow(
        /document_folders_creator_one_chk/,
      );

      const versionBase = {
        documentId: document.id,
        storageFileId: file.id,
        versionNumber: 7,
      };
      await expect(
        DocumentVersion.create({
          ...versionBase,
          uploadedByUserId: user.id,
          uploadedByCustomerAccountId: account.id,
        } as any),
      ).rejects.toThrow(/document_versions_uploader_one_chk/);
      await expect(
        DocumentVersion.create({ ...versionBase } as any),
      ).rejects.toThrow(/document_versions_uploader_one_chk/);
    });

    it('refuses to hard-delete a portal account that still created documents (RESTRICT)', async () => {
      const { account } = await setup();
      await expect(account.destroy()).rejects.toThrow(/foreign key constraint/);
    });

    it('accepts a user-created document (unchanged behavior)', async () => {
      const { organization, user } = await setup();
      const doc = await createDocument({
        data: { organizationId: organization.id, createdByUserId: user.id },
      });
      expect(doc.createdByCustomerAccountId).toBeNull();
    });

    it('rejects a request status outside the four values', async () => {
      const { organization, customer } = await setup();
      // validate: false skips the model's isIn so the DB CHECK is what rejects.
      await expect(
        CustomerDocumentRequest.create(
          {
            organizationId: organization.id,
            customerId: customer.id,
            title: 'x',
            status: 'rejected' as CustomerDocumentRequestStatus,
          } as any,
          { validate: false },
        ),
      ).rejects.toThrow(/customer_document_requests_status_chk/);
    });

    it('stores a request and the files a submission created', async () => {
      const { organization, customer, document, version } = await setup();
      const request = await createCustomerDocumentRequest({
        organizationId: organization.id,
        customerId: customer.id,
        data: { dueDate: '2026-12-31' },
      });
      expect(request.status).toBe(CustomerDocumentRequestStatus.PENDING);
      const file = await createCustomerDocumentRequestFile({
        requestId: request.id,
        documentId: document.id,
        versionId: version.id,
      });
      expect(file.createdAt).toBeInstanceOf(Date);
    });
  });

  describe('audit log', () => {
    it('records a portal account as actor', async () => {
      const { organization, account, document } = await setup();

      await module.get(AuditService).log({
        organizationId: organization.id,
        customerAccountId: account.id,
        action: AuditAction.CREATE,
        resourceType: 'document',
        resourceId: document.id,
      });

      const entry = await AuditLog.findOne({
        where: { organizationId: organization.id, resourceId: document.id },
      });
      expect(entry?.customerAccountId).toBe(account.id);
      expect(entry?.userId).toBeNull();
    });
  });

  describe('member screens', () => {
    it('document list shows the portal account as creator of folders and documents', async () => {
      const { organization, user, folder, document, customerCreator } =
        await setup();

      const result = await module.get(ListFoldersUseCase).execute({
        organizationId: organization.id,
        userId: user.id,
      });

      const listedFolder = result.folders.find((f) => f.id === folder.id);
      const listedDocument = result.documents.find((d) => d.id === document.id);
      expect(listedFolder?.createdBy).toEqual(customerCreator);
      expect(listedDocument?.createdBy).toEqual(customerCreator);
    });

    it('document list keeps the user creator shape for member-created rows', async () => {
      const { organization, user } = await setup();
      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Feito pelo escritório',
          createdByUserId: user.id,
        },
      });

      const result = await module.get(ListFoldersUseCase).execute({
        organizationId: organization.id,
        userId: user.id,
      });

      expect(
        result.documents.find((d) => d.id === document.id)?.createdBy,
      ).toEqual({
        type: 'user',
        id: user.id,
        firstName: 'Maria',
        lastName: 'Silva',
        email: user.email,
      });
    });

    it('folder tree shows the portal account as creator', async () => {
      const { organization, user, folder, document, customerCreator } =
        await setup();

      const tree = await module.get(GetFolderTreeUseCase).execute({
        organizationId: organization.id,
        userId: user.id,
      });

      expect(tree.find((n) => n.id === folder.id)?.createdBy).toEqual(
        customerCreator,
      );
      expect(tree.find((n) => n.id === document.id)?.createdBy).toEqual(
        customerCreator,
      );
    });

    it('version history shows the portal account as uploader', async () => {
      const { organization, document, version, customerCreator } =
        await setup();

      const { versions } = await module
        .get(ListDocumentVersionsUseCase)
        .execute({ documentId: document.id, organizationId: organization.id });

      expect(versions.find((v) => v.id === version.id)?.uploadedBy).toEqual(
        customerCreator,
      );
    });

    it('recent activities show the portal account as actor', async () => {
      const { organization, user, document, version, customerCreator } =
        await setup();

      const { activities } = await module
        .get(GetRecentActivitiesUseCase)
        .execute({
          organizationId: organization.id,
          userId: user.id,
          limit: 20,
          days: 7,
        });

      const created = activities.find((a) => a.id === `doc-${document.id}`);
      const uploaded = activities.find((a) => a.id === `version-${version.id}`);
      expect(created?.user).toEqual(customerCreator);
      expect(uploaded?.user).toEqual(customerCreator);
    });

    it('approval workflows name the portal account as uploader', async () => {
      const { organization, member, document, version } = await setup();
      const policy = await createApprovalPolicy({
        data: {
          organizationId: organization.id,
          createdByMemberId: member.id,
        },
      });
      await createApprovalWorkflow({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          approvalPolicyId: policy.id,
          status: ApprovalWorkflowStatus.IN_PROGRESS,
          initiatedByMemberId: member.id,
        },
      });

      const workflows = await module.get(GetDocumentWorkflowsUseCase).execute({
        documentId: document.id,
        organizationId: organization.id,
      });

      expect(workflows[0].version.uploadedBy).toEqual({
        name: 'Padaria Pão Quente (portal)',
      });
    });
  });
});
