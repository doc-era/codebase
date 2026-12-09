import { TestingModule } from '@nestjs/testing';
import { createOcrScenario } from '../../../../../../../tests/helpers/document-intelligence';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { ListSuggestedDatesUseCase } from './list-suggested-dates.useCase';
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

describe('ListSuggestedDatesUseCase', () => {
  let module: TestingModule;
  let listSuggestedDatesUseCase: ListSuggestedDatesUseCase;
  let sequelize: Sequelize;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [ListSuggestedDatesUseCase],
    }).compile();

    listSuggestedDatesUseCase = module.get<ListSuggestedDatesUseCase>(
      ListSuggestedDatesUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should list all suggested dates (no filter)', async () => {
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
          labelSuggestion: 'Pending Date',
          status: SuggestedDateStatus.PENDING,
        },
      });

      await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-06-30',
          labelSuggestion: 'Accepted Date',
          status: SuggestedDateStatus.ACCEPTED,
          acceptedAt: new Date(),
          acceptedByUserId: user.id,
        },
      });

      await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-03-15',
          labelSuggestion: 'Rejected Date',
          status: SuggestedDateStatus.REJECTED,
          rejectedReason: 'Not relevant',
        },
      });

      const params = {
        documentId: document.id,
        organizationId: organization.id,
      };

      const result = await listSuggestedDatesUseCase.execute(params);

      expect(result).toHaveLength(3);
      expect(result.map((r) => r.status)).toContain(
        SuggestedDateStatus.PENDING,
      );
      expect(result.map((r) => r.status)).toContain(
        SuggestedDateStatus.ACCEPTED,
      );
      expect(result.map((r) => r.status)).toContain(
        SuggestedDateStatus.REJECTED,
      );
    });

    it('should list only pending dates', async () => {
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
          labelSuggestion: 'Accepted Date',
          status: SuggestedDateStatus.ACCEPTED,
          acceptedAt: new Date(),
          acceptedByUserId: user.id,
        },
      });

      const params = {
        documentId: document.id,
        organizationId: organization.id,
        status: SuggestedDateStatus.PENDING,
      };

      const result = await listSuggestedDatesUseCase.execute(params);

      expect(result).toHaveLength(2);
      expect(
        result.every((r) => r.status === SuggestedDateStatus.PENDING),
      ).toBe(true);
      expect(result.map((r) => r.labelSuggestion)).toContain('Pending Date 1');
      expect(result.map((r) => r.labelSuggestion)).toContain('Pending Date 2');
    });

    it('should list only accepted dates', async () => {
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
          labelSuggestion: 'Accepted Date',
          status: SuggestedDateStatus.ACCEPTED,
          acceptedAt: new Date(),
          acceptedByUserId: user.id,
        },
      });

      await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-06-30',
          labelSuggestion: 'Pending Date',
          status: SuggestedDateStatus.PENDING,
        },
      });

      const params = {
        documentId: document.id,
        organizationId: organization.id,
        status: SuggestedDateStatus.ACCEPTED,
      };

      const result = await listSuggestedDatesUseCase.execute(params);

      expect(result).toHaveLength(1);
      expect(result[0].status).toBe(SuggestedDateStatus.ACCEPTED);
      expect(result[0].labelSuggestion).toBe('Accepted Date');
    });

    it('should list only rejected dates', async () => {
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
          labelSuggestion: 'Rejected Date',
          status: SuggestedDateStatus.REJECTED,
          rejectedReason: 'Not relevant',
        },
      });

      await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-06-30',
          labelSuggestion: 'Pending Date',
          status: SuggestedDateStatus.PENDING,
        },
      });

      const params = {
        documentId: document.id,
        organizationId: organization.id,
        status: SuggestedDateStatus.REJECTED,
      };

      const result = await listSuggestedDatesUseCase.execute(params);

      expect(result).toHaveLength(1);
      expect(result[0].status).toBe(SuggestedDateStatus.REJECTED);
      expect(result[0].labelSuggestion).toBe('Rejected Date');
      expect(result[0].rejectedReason).toBe('Not relevant');
    });

    it('should verify ordering (status ASC, date ASC)', async () => {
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

      // Create in mixed order
      await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-12-31',
          labelSuggestion: 'Rejected Late',
          status: SuggestedDateStatus.REJECTED,
        },
      });

      await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-01-01',
          labelSuggestion: 'Pending Early',
          status: SuggestedDateStatus.PENDING,
        },
      });

      await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-06-15',
          labelSuggestion: 'Accepted Mid',
          status: SuggestedDateStatus.ACCEPTED,
          acceptedAt: new Date(),
          acceptedByUserId: user.id,
        },
      });

      await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-12-01',
          labelSuggestion: 'Pending Late',
          status: SuggestedDateStatus.PENDING,
        },
      });

      const params = {
        documentId: document.id,
        organizationId: organization.id,
      };

      const result = await listSuggestedDatesUseCase.execute(params);

      expect(result).toHaveLength(4);

      // Verify status ordering: pending (status 'pending' sorts first), then accepted, then rejected
      const statuses = result.map((r) => r.status);
      const pendingCount = statuses.filter(
        (s) => s === SuggestedDateStatus.PENDING,
      ).length;
      const acceptedCount = statuses.filter(
        (s) => s === SuggestedDateStatus.ACCEPTED,
      ).length;
      const rejectedCount = statuses.filter(
        (s) => s === SuggestedDateStatus.REJECTED,
      ).length;

      expect(pendingCount).toBe(2);
      expect(acceptedCount).toBe(1);
      expect(rejectedCount).toBe(1);

      // First two should be pending, ordered by date
      expect(result[0].status).toBe(SuggestedDateStatus.PENDING);
      expect(result[0].suggestedDate).toBe('2024-01-01');
      expect(result[1].status).toBe(SuggestedDateStatus.PENDING);
      expect(result[1].suggestedDate).toBe('2024-12-01');
    });

    it('should include acceptedBy user information', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: {
          email: generateUniqueEmail('user'),
          firstName: 'John',
          lastName: 'Doe',
        },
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
          labelSuggestion: 'Accepted Date',
          status: SuggestedDateStatus.ACCEPTED,
          acceptedAt: new Date(),
          acceptedByUserId: user.id,
        },
      });

      const params = {
        documentId: document.id,
        organizationId: organization.id,
      };

      const result = await listSuggestedDatesUseCase.execute(params);

      expect(result).toHaveLength(1);
      expect(result[0].acceptedBy).toBeDefined();
      expect(result[0].acceptedBy).toMatchObject({
        firstName: 'John',
        lastName: 'Doe',
      });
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

        const result = await listSuggestedDatesUseCase.execute(
          params,
          transaction,
        );

        expect(result).toBeDefined();
        expect(result.length).toBeGreaterThan(0);

        await transaction.commit();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
    });
  });

  describe('Edge Cases', () => {
    it('should return empty result set when no suggested dates', async () => {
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

      const result = await listSuggestedDatesUseCase.execute(params);

      expect(result).toHaveLength(0);
      expect(result).toEqual([]);
    });

    it('should handle multiple statuses mixed', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user1 = await createUser({
        data: {
          email: generateUniqueEmail('user1'),
          firstName: 'Alice',
          lastName: 'Smith',
        },
      });

      const user2 = await createUser({
        data: {
          email: generateUniqueEmail('user2'),
          firstName: 'Bob',
          lastName: 'Johnson',
        },
      });

      await createOrganizationMember({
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

      await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-01-15',
          labelSuggestion: 'Pending 1',
          status: SuggestedDateStatus.PENDING,
        },
      });

      await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-03-20',
          labelSuggestion: 'Accepted 1',
          status: SuggestedDateStatus.ACCEPTED,
          acceptedAt: new Date('2024-01-01'),
          acceptedByUserId: user1.id,
        },
      });

      await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-05-10',
          labelSuggestion: 'Rejected 1',
          status: SuggestedDateStatus.REJECTED,
          rejectedReason: 'Incorrect',
        },
      });

      await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-07-25',
          labelSuggestion: 'Pending 2',
          status: SuggestedDateStatus.PENDING,
        },
      });

      await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-09-30',
          labelSuggestion: 'Accepted 2',
          status: SuggestedDateStatus.ACCEPTED,
          acceptedAt: new Date('2024-05-01'),
          acceptedByUserId: user2.id,
        },
      });

      const params = {
        documentId: document.id,
        organizationId: organization.id,
      };

      const result = await listSuggestedDatesUseCase.execute(params);

      expect(result).toHaveLength(5);

      // Verify different accepted by users
      const accepted = result.filter(
        (r) => r.status === SuggestedDateStatus.ACCEPTED,
      );
      expect(accepted).toHaveLength(2);
      expect(accepted[0].acceptedBy?.firstName).toBeDefined();
      expect(accepted[1].acceptedBy?.firstName).toBeDefined();
    });

    it('should verify acceptedBy is undefined for pending/rejected', async () => {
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
          labelSuggestion: 'Pending Date',
          status: SuggestedDateStatus.PENDING,
        },
      });

      await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-06-30',
          labelSuggestion: 'Rejected Date',
          status: SuggestedDateStatus.REJECTED,
          rejectedReason: 'Not needed',
        },
      });

      const params = {
        documentId: document.id,
        organizationId: organization.id,
      };

      const result = await listSuggestedDatesUseCase.execute(params);

      expect(result).toHaveLength(2);

      const pending = result.find(
        (r) => r.status === SuggestedDateStatus.PENDING,
      );
      const rejected = result.find(
        (r) => r.status === SuggestedDateStatus.REJECTED,
      );

      expect(pending?.acceptedBy).toBeUndefined();
      expect(pending?.acceptedAt).toBeFalsy();

      expect(rejected?.acceptedBy).toBeUndefined();
      expect(rejected?.acceptedAt).toBeFalsy();
      expect(rejected?.rejectedReason).toBe('Not needed');
    });

    it('should handle large number of suggested dates', async () => {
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

      // Create 20 suggested dates
      for (let i = 1; i <= 20; i++) {
        await createSuggestedDocumentDate({
          data: {
            documentId: document.id,
            documentVersionId: version.id,
            suggestedDate: `2024-${String(i % 12 || 12).padStart(2, '0')}-${String(i % 28 || 1).padStart(2, '0')}`,
            labelSuggestion: `Date ${i}`,
            status: SuggestedDateStatus.PENDING,
          },
        });
      }

      const params = {
        documentId: document.id,
        organizationId: organization.id,
      };

      const result = await listSuggestedDatesUseCase.execute(params);

      expect(result).toHaveLength(20);
      expect(
        result.every((r) => r.status === SuggestedDateStatus.PENDING),
      ).toBe(true);
    });

    it('should handle dates without contextText', async () => {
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
          labelSuggestion: 'Date Without Context',
          status: SuggestedDateStatus.PENDING,
        },
      });

      // Manually update contextText to null to override factory default
      await suggestedDate.update({ contextText: null });

      const params = {
        documentId: document.id,
        organizationId: organization.id,
      };

      const result = await listSuggestedDatesUseCase.execute(params);

      expect(result).toHaveLength(1);
      expect(result[0].contextText).toBeFalsy();
      expect(result[0].labelSuggestion).toBe('Date Without Context');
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
      const result = await listSuggestedDatesUseCase.execute({
        organizationId: own.organization.id,
        documentId: other.document.id,
      });

      expect(result).toEqual([]);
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

      const result = await listSuggestedDatesUseCase.execute({
        organizationId: other.organization.id,
        documentId: other.document.id,
      });

      expect(result.map((d) => d.suggestedDate)).toEqual(['2099-05-10']);
    });
  });
});
