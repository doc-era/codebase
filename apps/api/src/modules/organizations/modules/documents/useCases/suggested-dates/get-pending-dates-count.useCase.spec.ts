import { TestingModule } from '@nestjs/testing';
import { createOcrScenario } from '../../../../../../../tests/helpers/document-intelligence';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { GetPendingDatesCountUseCase } from './get-pending-dates-count.useCase';
import { Sequelize } from 'sequelize-typescript';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createDocument } from '../../../../../../../tests/factories/document.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { createDocumentVersion } from '../../../../../../../tests/factories/documentVersion.factory';
import { createStorageFile } from '../../../../../../../tests/factories/storageFile.factory';
import { createSuggestedDocumentDate } from '../../../../../../../tests/factories/suggestedDocumentDate.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { SuggestedDateStatus } from '../../../../../../shared/enums/suggested-date-status.enum';

describe('GetPendingDatesCountUseCase', () => {
  let module: TestingModule;
  let getPendingDatesCountUseCase: GetPendingDatesCountUseCase;
  let sequelize: Sequelize;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [GetPendingDatesCountUseCase],
    }).compile();

    getPendingDatesCountUseCase = module.get<GetPendingDatesCountUseCase>(
      GetPendingDatesCountUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should count pending dates for document', async () => {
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

      await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-12-31',
          labelSuggestion: 'Pending Date 1',
          status: SuggestedDateStatus.PENDING,
        },
      });

      await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-06-30',
          labelSuggestion: 'Pending Date 2',
          status: SuggestedDateStatus.PENDING,
        },
      });

      await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-03-15',
          labelSuggestion: 'Pending Date 3',
          status: SuggestedDateStatus.PENDING,
        },
      });

      const params = {
        documentId: document.id,
        organizationId: organization.id,
      };

      const result = await getPendingDatesCountUseCase.execute(params);

      expect(result).toMatchObject({
        count: 3,
      });
    });

    it('should return zero when no pending dates', async () => {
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

      const params = {
        documentId: document.id,
        organizationId: organization.id,
      };

      const result = await getPendingDatesCountUseCase.execute(params);

      expect(result.count).toBe(0);
    });

    it('should only count pending (not accepted/rejected)', async () => {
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

      // Create 2 pending
      await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-12-31',
          labelSuggestion: 'Pending Date 1',
          status: SuggestedDateStatus.PENDING,
        },
      });

      await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-06-30',
          labelSuggestion: 'Pending Date 2',
          status: SuggestedDateStatus.PENDING,
        },
      });

      // Create 3 accepted
      await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-03-15',
          labelSuggestion: 'Accepted Date 1',
          status: SuggestedDateStatus.ACCEPTED,
          acceptedAt: new Date(),
          acceptedByUserId: user.id,
        },
      });

      await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-04-20',
          labelSuggestion: 'Accepted Date 2',
          status: SuggestedDateStatus.ACCEPTED,
          acceptedAt: new Date(),
          acceptedByUserId: user.id,
        },
      });

      await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-05-25',
          labelSuggestion: 'Accepted Date 3',
          status: SuggestedDateStatus.ACCEPTED,
          acceptedAt: new Date(),
          acceptedByUserId: user.id,
        },
      });

      // Create 1 rejected
      await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-07-10',
          labelSuggestion: 'Rejected Date',
          status: SuggestedDateStatus.REJECTED,
          rejectedReason: 'Not relevant',
        },
      });

      const params = {
        documentId: document.id,
        organizationId: organization.id,
      };

      const result = await getPendingDatesCountUseCase.execute(params);

      // Should only count the 2 pending, not the 3 accepted or 1 rejected
      expect(result.count).toBe(2);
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

      await createSuggestedDocumentDate({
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
          documentId: document.id,
          organizationId: organization.id,
        };

        const result = await getPendingDatesCountUseCase.execute(
          params,
          transaction,
        );

        expect(result).toBeDefined();
        expect(result.count).toBeGreaterThanOrEqual(1);

        await transaction.commit();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
    });
  });

  describe('Edge Cases', () => {
    it('should handle document with mixed statuses (only count pending)', async () => {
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

      // Create multiple with different statuses
      await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-01-15',
          labelSuggestion: 'Pending',
          status: SuggestedDateStatus.PENDING,
        },
      });

      await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-02-20',
          labelSuggestion: 'Accepted',
          status: SuggestedDateStatus.ACCEPTED,
          acceptedAt: new Date(),
          acceptedByUserId: user.id,
        },
      });

      await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-03-25',
          labelSuggestion: 'Rejected',
          status: SuggestedDateStatus.REJECTED,
          rejectedReason: 'Wrong',
        },
      });

      await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-04-30',
          labelSuggestion: 'Another Pending',
          status: SuggestedDateStatus.PENDING,
        },
      });

      const params = {
        documentId: document.id,
        organizationId: organization.id,
      };

      const result = await getPendingDatesCountUseCase.execute(params);

      // Should only count 2 pending
      expect(result.count).toBe(2);
    });

    it('should handle document with no suggested dates', async () => {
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

      const params = {
        documentId: document.id,
        organizationId: organization.id,
      };

      const result = await getPendingDatesCountUseCase.execute(params);

      expect(result.count).toBe(0);
    });

    it('should handle multiple documents with different counts', async () => {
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

      const document1 = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Document 1',
          createdByUserId: user.id,
        },
      });

      const document2 = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Document 2',
          createdByUserId: user.id,
        },
      });

      const document3 = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Document 3',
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

      const version1 = await createDocumentVersion({
        data: {
          documentId: document1.id,
          storageFileId: storageFile.id,
          versionNumber: 1,
          uploadedByUserId: user.id,
        },
      });

      const version2 = await createDocumentVersion({
        data: {
          documentId: document2.id,
          storageFileId: storageFile.id,
          versionNumber: 1,
          uploadedByUserId: user.id,
        },
      });

      const version3 = await createDocumentVersion({
        data: {
          documentId: document3.id,
          storageFileId: storageFile.id,
          versionNumber: 1,
          uploadedByUserId: user.id,
        },
      });

      // Document 1: 3 pending dates
      await createSuggestedDocumentDate({
        data: {
          documentId: document1.id,
          documentVersionId: version1.id,
          suggestedDate: '2024-01-01',
          labelSuggestion: 'Date 1',
          status: SuggestedDateStatus.PENDING,
        },
      });

      await createSuggestedDocumentDate({
        data: {
          documentId: document1.id,
          documentVersionId: version1.id,
          suggestedDate: '2024-02-01',
          labelSuggestion: 'Date 2',
          status: SuggestedDateStatus.PENDING,
        },
      });

      await createSuggestedDocumentDate({
        data: {
          documentId: document1.id,
          documentVersionId: version1.id,
          suggestedDate: '2024-03-01',
          labelSuggestion: 'Date 3',
          status: SuggestedDateStatus.PENDING,
        },
      });

      // Document 2: 1 pending date
      await createSuggestedDocumentDate({
        data: {
          documentId: document2.id,
          documentVersionId: version2.id,
          suggestedDate: '2024-04-01',
          labelSuggestion: 'Date 4',
          status: SuggestedDateStatus.PENDING,
        },
      });

      // Document 3: 0 pending dates (all accepted)
      await createSuggestedDocumentDate({
        data: {
          documentId: document3.id,
          documentVersionId: version3.id,
          suggestedDate: '2024-05-01',
          labelSuggestion: 'Date 5',
          status: SuggestedDateStatus.ACCEPTED,
          acceptedAt: new Date(),
          acceptedByUserId: user.id,
        },
      });

      // Test document 1
      const result1 = await getPendingDatesCountUseCase.execute({
        documentId: document1.id,
        organizationId: organization.id,
      });
      expect(result1.count).toBe(3);

      // Test document 2
      const result2 = await getPendingDatesCountUseCase.execute({
        documentId: document2.id,
        organizationId: organization.id,
      });
      expect(result2.count).toBe(1);

      // Test document 3
      const result3 = await getPendingDatesCountUseCase.execute({
        documentId: document3.id,
        organizationId: organization.id,
      });
      expect(result3.count).toBe(0);
    });

    it('should handle document with only accepted dates', async () => {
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

      // Create only accepted dates
      await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-01-01',
          labelSuggestion: 'Accepted 1',
          status: SuggestedDateStatus.ACCEPTED,
          acceptedAt: new Date(),
          acceptedByUserId: user.id,
        },
      });

      await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-02-01',
          labelSuggestion: 'Accepted 2',
          status: SuggestedDateStatus.ACCEPTED,
          acceptedAt: new Date(),
          acceptedByUserId: user.id,
        },
      });

      const params = {
        documentId: document.id,
        organizationId: organization.id,
      };

      const result = await getPendingDatesCountUseCase.execute(params);

      expect(result.count).toBe(0);
    });

    it('should handle document with only rejected dates', async () => {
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

      // Create only rejected dates
      await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-01-01',
          labelSuggestion: 'Rejected 1',
          status: SuggestedDateStatus.REJECTED,
          rejectedReason: 'Reason 1',
        },
      });

      await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-02-01',
          labelSuggestion: 'Rejected 2',
          status: SuggestedDateStatus.REJECTED,
          rejectedReason: 'Reason 2',
        },
      });

      const params = {
        documentId: document.id,
        organizationId: organization.id,
      };

      const result = await getPendingDatesCountUseCase.execute(params);

      expect(result.count).toBe(0);
    });
  });

  describe('Organization isolation', () => {
    it("does not expose the suggestions of another organization's document", async () => {
      const own = await createOcrScenario();
      const other = await createOcrScenario();
      await createSuggestedDocumentDate({
        data: {
          documentId: other.document.id,
          documentVersionId: other.version.id,
          suggestedDate: '2099-05-10',
          status: SuggestedDateStatus.PENDING,
        },
      });

      // A member of `own` asking for the other org's document id
      const result = await getPendingDatesCountUseCase.execute({
        organizationId: own.organization.id,
        documentId: other.document.id,
      });

      expect(result).toEqual({ count: 0 });
    });

    it("still returns them within the document's own organization", async () => {
      const other = await createOcrScenario();
      await createSuggestedDocumentDate({
        data: {
          documentId: other.document.id,
          documentVersionId: other.version.id,
          suggestedDate: '2099-05-10',
          status: SuggestedDateStatus.PENDING,
        },
      });

      const result = await getPendingDatesCountUseCase.execute({
        organizationId: other.organization.id,
        documentId: other.document.id,
      });

      expect(result).toEqual({ count: 1 });
    });
  });
});
