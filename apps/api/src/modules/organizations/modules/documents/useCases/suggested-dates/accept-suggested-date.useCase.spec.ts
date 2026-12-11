import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { CheckDocumentAccessUseCase } from '../check-document-access.useCase';
import { AcceptSuggestedDateUseCase } from './accept-suggested-date.useCase';
import { Sequelize } from 'sequelize-typescript';
import SuggestedDocumentDate from '../../../../../../database/models/suggested-document-date.model';
import DocumentDate from '../../../../../../database/models/document-date.model';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createDocument } from '../../../../../../../tests/factories/document.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { createDocumentVersion } from '../../../../../../../tests/factories/documentVersion.factory';
import { createStorageFile } from '../../../../../../../tests/factories/storageFile.factory';
import { createSuggestedDocumentDate } from '../../../../../../../tests/factories/suggestedDocumentDate.factory';
import { createOrganizationDepartment } from '../../../../../../../tests/factories/organizationDepartment.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import {
  generateUniqueOrgName,
  generateUniqueDepartmentName,
} from '../../../../../../../tests/helpers/organization';
import { randomUUID } from 'node:crypto';
import { SuggestedDateStatus } from '../../../../../../shared/enums/suggested-date-status.enum';

describe('AcceptSuggestedDateUseCase', () => {
  let module: TestingModule;
  let acceptSuggestedDateUseCase: AcceptSuggestedDateUseCase;
  let sequelize: Sequelize;
  let suggestedDateModel: typeof SuggestedDocumentDate;
  let documentDateModel: typeof DocumentDate;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [AcceptSuggestedDateUseCase, CheckDocumentAccessUseCase],
    }).compile();

    acceptSuggestedDateUseCase = module.get<AcceptSuggestedDateUseCase>(
      AcceptSuggestedDateUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    suggestedDateModel = sequelize.models
      .SuggestedDocumentDate as typeof SuggestedDocumentDate;
    documentDateModel = sequelize.models.DocumentDate as typeof DocumentDate;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should accept suggested date with default label', async () => {
      const organization = await createOrganization({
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

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const storageFile = await createStorageFile({
        data: {
          organizationId: organization.id,
          originalFilename: 'test.pdf',
          mimeType: 'application/pdf',
          size: 1024,
        },
      });

      const version = await createDocumentVersion({
        data: {
          documentId: document.id,
          storageFileId: storageFile.id,
          versionNumber: 1,
          uploadedByUserId: user.id,
        },
      });

      const suggestedDate = await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-12-31',
          labelSuggestion: 'Contract End Date',
          contextText: 'Found in contract section',
          confidenceScore: 0.9,
          status: SuggestedDateStatus.PENDING,
        },
      });

      const params = {
        suggestedDateId: suggestedDate.id,
        organizationId: organization.id,
        userId: user.id,
      };

      const result = await acceptSuggestedDateUseCase.execute(params);

      expect(result).toMatchObject({
        suggestedDateId: suggestedDate.id,
        documentDateId: expect.any(String),
        acceptedAt: expect.any(Date),
      });

      // Verify suggested date was updated
      const updatedSuggestedDate = await suggestedDateModel.findByPk(
        suggestedDate.id,
      );
      expect(updatedSuggestedDate?.status).toBe(SuggestedDateStatus.ACCEPTED);
      expect(updatedSuggestedDate?.acceptedAt).toBeDefined();
      expect(updatedSuggestedDate?.acceptedByUserId).toBe(user.id);

      // Verify document date was created
      const documentDate = await documentDateModel.findByPk(
        result.documentDateId,
      );
      expect(documentDate).toBeDefined();
      expect(documentDate?.documentId).toBe(document.id);
      expect(documentDate?.label).toBe('Contract End Date');
      expect(documentDate?.date).toBe('2024-12-31');
      expect(documentDate?.createdByUserId).toBe(user.id);
    });

    it('should accept suggested date with custom label', async () => {
      const organization = await createOrganization({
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

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const storageFile = await createStorageFile({
        data: {
          organizationId: organization.id,
          originalFilename: 'test.pdf',
          mimeType: 'application/pdf',
          size: 1024,
        },
      });

      const version = await createDocumentVersion({
        data: {
          documentId: document.id,
          storageFileId: storageFile.id,
          versionNumber: 1,
          uploadedByUserId: user.id,
        },
      });

      const suggestedDate = await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2025-06-30',
          labelSuggestion: 'Renewal Date',
          status: SuggestedDateStatus.PENDING,
        },
      });

      const params = {
        suggestedDateId: suggestedDate.id,
        organizationId: organization.id,
        userId: user.id,
        customLabel: 'Custom Renewal Date',
      };

      const result = await acceptSuggestedDateUseCase.execute(params);

      expect(result.documentDateId).toBeDefined();

      // Verify document date was created with custom label
      const documentDate = await documentDateModel.findByPk(
        result.documentDateId,
      );
      expect(documentDate?.label).toBe('Custom Renewal Date');
      expect(documentDate?.date).toBe('2025-06-30');
    });

    it('should verify document date is created correctly', async () => {
      const organization = await createOrganization({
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

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const storageFile = await createStorageFile({
        data: {
          organizationId: organization.id,
          originalFilename: 'test.pdf',
          mimeType: 'application/pdf',
          size: 1024,
        },
      });

      const version = await createDocumentVersion({
        data: {
          documentId: document.id,
          storageFileId: storageFile.id,
          versionNumber: 1,
          uploadedByUserId: user.id,
        },
      });

      const suggestedDate = await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-03-15',
          labelSuggestion: 'Payment Due',
          confidenceScore: 0.95,
          status: SuggestedDateStatus.PENDING,
        },
      });

      const params = {
        suggestedDateId: suggestedDate.id,
        organizationId: organization.id,
        userId: user.id,
      };

      const result = await acceptSuggestedDateUseCase.execute(params);

      // Verify all document date fields
      const documentDate = await documentDateModel.findByPk(
        result.documentDateId,
      );
      expect(documentDate).toMatchObject({
        id: result.documentDateId,
        documentId: document.id,
        label: 'Payment Due',
        date: '2024-03-15',
        resolved: false,
        resolvedAt: null,
        resolvedByUserId: null,
        resolutionNotes: null,
        createdByUserId: user.id,
      });
      expect(documentDate?.createdAt).toBeDefined();
      expect(documentDate?.updatedAt).toBeDefined();
    });

    it('should work with transaction', async () => {
      const organization = await createOrganization({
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

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const storageFile = await createStorageFile({
        data: {
          organizationId: organization.id,
          originalFilename: 'test.pdf',
          mimeType: 'application/pdf',
          size: 1024,
        },
      });

      const version = await createDocumentVersion({
        data: {
          documentId: document.id,
          storageFileId: storageFile.id,
          versionNumber: 1,
          uploadedByUserId: user.id,
        },
      });

      const suggestedDate = await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-12-31',
          labelSuggestion: 'Test Date',
          status: SuggestedDateStatus.PENDING,
        },
      });

      const transaction = await sequelize.transaction();

      try {
        const params = {
          suggestedDateId: suggestedDate.id,
          organizationId: organization.id,
          userId: user.id,
        };

        const result = await acceptSuggestedDateUseCase.execute(
          params,
          transaction,
        );

        expect(result).toBeDefined();
        expect(result.documentDateId).toBeDefined();

        await transaction.commit();

        // Verify changes persisted
        const updatedSuggestedDate = await suggestedDateModel.findByPk(
          suggestedDate.id,
        );
        expect(updatedSuggestedDate?.status).toBe(SuggestedDateStatus.ACCEPTED);
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
    });
  });

  describe('Failure Cases', () => {
    it('should throw error when suggested date not found', async () => {
      const organization = await createOrganization({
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
        suggestedDateId: randomUUID(),
        organizationId: organization.id,
        userId: user.id,
      };

      await expect(
        acceptSuggestedDateUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.dates.suggestedNotFound',
      });
    });

    it('should throw error when user has no access to document', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user1 = await createUser({
        data: { email: generateUniqueEmail('user1') },
      });

      const user2 = await createUser({
        data: { email: generateUniqueEmail('user2') },
      });

      const member1 = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user1.id,
        },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user2.id,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user1.id,
        },
      });

      // Create department and assign document to it
      const department = await createOrganizationDepartment({
        data: {
          name: generateUniqueDepartmentName('Department'),
        },
        organizationId: organization.id,
      });

      await sequelize.models.DocumentDepartment.create({
        documentId: document.id,
        departmentId: department.id,
      });

      // Only user1 is in the department
      await sequelize.models.OrganizationMemberDepartment.create({
        organizationMemberId: member1.id,
        departmentId: department.id,
      });

      const storageFile = await createStorageFile({
        data: {
          organizationId: organization.id,
          originalFilename: 'test.pdf',
          mimeType: 'application/pdf',
          size: 1024,
        },
      });

      const version = await createDocumentVersion({
        data: {
          documentId: document.id,
          storageFileId: storageFile.id,
          versionNumber: 1,
          uploadedByUserId: user1.id,
        },
      });

      const suggestedDate = await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-12-31',
          labelSuggestion: 'Test Date',
          status: SuggestedDateStatus.PENDING,
        },
      });

      // user2 tries to accept but has no access
      const params = {
        suggestedDateId: suggestedDate.id,
        organizationId: organization.id,
        userId: user2.id,
      };

      await expect(
        acceptSuggestedDateUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 403,
        code: 'errors.documents.access.notInDocumentDepartment',
      });
    });

    it('should throw error when suggested date already accepted', async () => {
      const organization = await createOrganization({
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

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const storageFile = await createStorageFile({
        data: {
          organizationId: organization.id,
          originalFilename: 'test.pdf',
          mimeType: 'application/pdf',
          size: 1024,
        },
      });

      const version = await createDocumentVersion({
        data: {
          documentId: document.id,
          storageFileId: storageFile.id,
          versionNumber: 1,
          uploadedByUserId: user.id,
        },
      });

      const suggestedDate = await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-12-31',
          labelSuggestion: 'Test Date',
          status: SuggestedDateStatus.ACCEPTED,
          acceptedAt: new Date(),
          acceptedByUserId: user.id,
        },
      });

      const params = {
        suggestedDateId: suggestedDate.id,
        organizationId: organization.id,
        userId: user.id,
      };

      await expect(
        acceptSuggestedDateUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.dates.suggestedAlreadyHandled',
        params: { status: 'accepted' },
      });
    });

    it('should throw error when suggested date already rejected', async () => {
      const organization = await createOrganization({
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

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const storageFile = await createStorageFile({
        data: {
          organizationId: organization.id,
          originalFilename: 'test.pdf',
          mimeType: 'application/pdf',
          size: 1024,
        },
      });

      const version = await createDocumentVersion({
        data: {
          documentId: document.id,
          storageFileId: storageFile.id,
          versionNumber: 1,
          uploadedByUserId: user.id,
        },
      });

      const suggestedDate = await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-12-31',
          labelSuggestion: 'Test Date',
          status: SuggestedDateStatus.REJECTED,
          rejectedReason: 'Not relevant',
        },
      });

      const params = {
        suggestedDateId: suggestedDate.id,
        organizationId: organization.id,
        userId: user.id,
      };

      await expect(
        acceptSuggestedDateUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.dates.suggestedAlreadyHandled',
        params: { status: 'rejected' },
      });
    });

    it('should throw error when user not member of organization', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const ownerUser = await createUser({
        data: { email: generateUniqueEmail('owner') },
      });

      const nonMemberUser = await createUser({
        data: { email: generateUniqueEmail('nonmember') },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: ownerUser.id,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: ownerUser.id,
        },
      });

      const storageFile = await createStorageFile({
        data: {
          organizationId: organization.id,
          originalFilename: 'test.pdf',
          mimeType: 'application/pdf',
          size: 1024,
        },
      });

      const version = await createDocumentVersion({
        data: {
          documentId: document.id,
          storageFileId: storageFile.id,
          versionNumber: 1,
          uploadedByUserId: ownerUser.id,
        },
      });

      const suggestedDate = await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-12-31',
          labelSuggestion: 'Test Date',
          status: SuggestedDateStatus.PENDING,
        },
      });

      // Non-member user tries to accept
      const params = {
        suggestedDateId: suggestedDate.id,
        organizationId: organization.id,
        userId: nonMemberUser.id,
      };

      await expect(
        acceptSuggestedDateUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 403,
        code: 'errors.documents.access.notMember',
      });
    });

    it('should throw error when document in different organization', async () => {
      const organization1 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const organization2 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      await createOrganizationMember({
        data: {
          organizationId: organization1.id,
          userId: user.id,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization2.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const storageFile = await createStorageFile({
        data: {
          organizationId: organization2.id,
          originalFilename: 'test.pdf',
          mimeType: 'application/pdf',
          size: 1024,
        },
      });

      const version = await createDocumentVersion({
        data: {
          documentId: document.id,
          storageFileId: storageFile.id,
          versionNumber: 1,
          uploadedByUserId: user.id,
        },
      });

      const suggestedDate = await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-12-31',
          labelSuggestion: 'Test Date',
          status: SuggestedDateStatus.PENDING,
        },
      });

      // User tries to accept from different organization
      const params = {
        suggestedDateId: suggestedDate.id,
        organizationId: organization1.id,
        userId: user.id,
      };

      await expect(
        acceptSuggestedDateUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 403,
        code: 'errors.documents.access.notFound',
      });
    });
  });

  describe('Edge Cases', () => {
    it('should accept with empty custom label and use default', async () => {
      const organization = await createOrganization({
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

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const storageFile = await createStorageFile({
        data: {
          organizationId: organization.id,
          originalFilename: 'test.pdf',
          mimeType: 'application/pdf',
          size: 1024,
        },
      });

      const version = await createDocumentVersion({
        data: {
          documentId: document.id,
          storageFileId: storageFile.id,
          versionNumber: 1,
          uploadedByUserId: user.id,
        },
      });

      const suggestedDate = await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-12-31',
          labelSuggestion: 'Default Label',
          status: SuggestedDateStatus.PENDING,
        },
      });

      const params = {
        suggestedDateId: suggestedDate.id,
        organizationId: organization.id,
        userId: user.id,
        customLabel: '',
      };

      const result = await acceptSuggestedDateUseCase.execute(params);

      // Should use default label suggestion when custom label is empty
      const documentDate = await documentDateModel.findByPk(
        result.documentDateId,
      );
      expect(documentDate?.label).toBe('Default Label');
    });

    it('should accept date from different document version', async () => {
      const organization = await createOrganization({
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

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const storageFile1 = await createStorageFile({
        data: {
          organizationId: organization.id,
          originalFilename: 'test-v1.pdf',
          mimeType: 'application/pdf',
          size: 1024,
        },
      });

      const storageFile2 = await createStorageFile({
        data: {
          organizationId: organization.id,
          originalFilename: 'test-v2.pdf',
          mimeType: 'application/pdf',
          size: 2048,
        },
      });

      const version1 = await createDocumentVersion({
        data: {
          documentId: document.id,
          storageFileId: storageFile1.id,
          versionNumber: 1,
          uploadedByUserId: user.id,
        },
      });

      await createDocumentVersion({
        data: {
          documentId: document.id,
          storageFileId: storageFile2.id,
          versionNumber: 2,
          uploadedByUserId: user.id,
        },
      });

      // Create suggested date from version 1
      const suggestedDate = await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version1.id,
          suggestedDate: '2024-12-31',
          labelSuggestion: 'Version 1 Date',
          status: SuggestedDateStatus.PENDING,
        },
      });

      const params = {
        suggestedDateId: suggestedDate.id,
        organizationId: organization.id,
        userId: user.id,
      };

      const result = await acceptSuggestedDateUseCase.execute(params);

      expect(result.documentDateId).toBeDefined();

      // Verify document date references the document, not the version
      const documentDate = await documentDateModel.findByPk(
        result.documentDateId,
      );
      expect(documentDate?.documentId).toBe(document.id);
      expect(documentDate?.label).toBe('Version 1 Date');
    });

    it('should accept multiple suggested dates for same document', async () => {
      const organization = await createOrganization({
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

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const storageFile = await createStorageFile({
        data: {
          organizationId: organization.id,
          originalFilename: 'test.pdf',
          mimeType: 'application/pdf',
          size: 1024,
        },
      });

      const version = await createDocumentVersion({
        data: {
          documentId: document.id,
          storageFileId: storageFile.id,
          versionNumber: 1,
          uploadedByUserId: user.id,
        },
      });

      const suggestedDate1 = await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-06-30',
          labelSuggestion: 'Start Date',
          status: SuggestedDateStatus.PENDING,
        },
      });

      const suggestedDate2 = await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-12-31',
          labelSuggestion: 'End Date',
          status: SuggestedDateStatus.PENDING,
        },
      });

      // Accept first suggested date
      const params1 = {
        suggestedDateId: suggestedDate1.id,
        organizationId: organization.id,
        userId: user.id,
      };

      const result1 = await acceptSuggestedDateUseCase.execute(params1);
      expect(result1.documentDateId).toBeDefined();

      // Accept second suggested date
      const params2 = {
        suggestedDateId: suggestedDate2.id,
        organizationId: organization.id,
        userId: user.id,
      };

      const result2 = await acceptSuggestedDateUseCase.execute(params2);
      expect(result2.documentDateId).toBeDefined();

      // Verify both document dates were created
      const documentDates = await documentDateModel.findAll({
        where: { documentId: document.id },
      });
      expect(documentDates).toHaveLength(2);
      expect(documentDates.map((d) => d.label)).toContain('Start Date');
      expect(documentDates.map((d) => d.label)).toContain('End Date');
    });
  });
});
