import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { RejectSuggestedDateUseCase } from './reject-suggested-date.useCase';
import { Sequelize } from 'sequelize-typescript';
import SuggestedDocumentDate from '../../../../../../database/models/suggested-document-date.model';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createDocument } from '../../../../../../../tests/factories/document.factory';
import { createOrganizationMember } from '../../../../../../../tests/factories/organizationMember.factory';
import { createDocumentVersion } from '../../../../../../../tests/factories/documentVersion.factory';
import { createStorageFile } from '../../../../../../../tests/factories/storageFile.factory';
import { createSuggestedDocumentDate } from '../../../../../../../tests/factories/suggestedDocumentDate.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { randomUUID } from 'node:crypto';
import { SuggestedDateStatus } from '../../../../../../shared/enums/suggested-date-status.enum';

describe('RejectSuggestedDateUseCase', () => {
  let module: TestingModule;
  let rejectSuggestedDateUseCase: RejectSuggestedDateUseCase;
  let sequelize: Sequelize;
  let suggestedDateModel: typeof SuggestedDocumentDate;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [RejectSuggestedDateUseCase],
    }).compile();

    rejectSuggestedDateUseCase = module.get<RejectSuggestedDateUseCase>(
      RejectSuggestedDateUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    suggestedDateModel = sequelize.models
      .SuggestedDocumentDate as typeof SuggestedDocumentDate;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should reject suggested date without reason', async () => {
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
          status: SuggestedDateStatus.PENDING,
        },
      });

      const params = {
        suggestedDateId: suggestedDate.id,
        organizationId: organization.id,
      };

      const result = await rejectSuggestedDateUseCase.execute(params);

      expect(result).toMatchObject({
        suggestedDateId: suggestedDate.id,
        status: SuggestedDateStatus.REJECTED,
      });

      // Verify suggested date was updated
      const updatedSuggestedDate = await suggestedDateModel.findByPk(
        suggestedDate.id,
      );
      expect(updatedSuggestedDate?.status).toBe(SuggestedDateStatus.REJECTED);
      expect(updatedSuggestedDate?.rejectedReason).toBeNull();
    });

    it('should reject suggested date with reason', async () => {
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
          suggestedDate: '2024-06-30',
          labelSuggestion: 'Incorrect Date',
          status: SuggestedDateStatus.PENDING,
        },
      });

      const params = {
        suggestedDateId: suggestedDate.id,
        organizationId: organization.id,
        reason: 'Date is not relevant to this document',
      };

      const result = await rejectSuggestedDateUseCase.execute(params);

      expect(result.status).toBe(SuggestedDateStatus.REJECTED);

      // Verify suggested date was updated with reason
      const updatedSuggestedDate = await suggestedDateModel.findByPk(
        suggestedDate.id,
      );
      expect(updatedSuggestedDate?.status).toBe(SuggestedDateStatus.REJECTED);
      expect(updatedSuggestedDate?.rejectedReason).toBe(
        'Date is not relevant to this document',
      );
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
          reason: 'Test rejection',
        };

        const result = await rejectSuggestedDateUseCase.execute(
          params,
          transaction,
        );

        expect(result).toBeDefined();
        expect(result.status).toBe(SuggestedDateStatus.REJECTED);

        await transaction.commit();

        // Verify changes persisted
        const updatedSuggestedDate = await suggestedDateModel.findByPk(
          suggestedDate.id,
        );
        expect(updatedSuggestedDate?.status).toBe(SuggestedDateStatus.REJECTED);
        expect(updatedSuggestedDate?.rejectedReason).toBe('Test rejection');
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

      const params = {
        suggestedDateId: randomUUID(),
        organizationId: organization.id,
      };

      await expect(
        rejectSuggestedDateUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.dates.suggestedNotFound',
      });
    });

    it('should throw error when already accepted', async () => {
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
        reason: 'Should not work',
      };

      await expect(
        rejectSuggestedDateUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.dates.suggestedAlreadyHandled',
        params: { status: 'accepted' },
      });
    });

    it('should throw error when already rejected', async () => {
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
          rejectedReason: 'Already rejected',
        },
      });

      const params = {
        suggestedDateId: suggestedDate.id,
        organizationId: organization.id,
        reason: 'Reject again',
      };

      await expect(
        rejectSuggestedDateUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.dates.suggestedAlreadyHandled',
        params: { status: 'rejected' },
      });
    });
  });

  describe('Edge Cases', () => {
    it('should reject with very long reason text', async () => {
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

      const longReason =
        'This is a very long rejection reason that explains in great detail why this suggested date is not appropriate for the document. '.repeat(
          10,
        );

      const params = {
        suggestedDateId: suggestedDate.id,
        organizationId: organization.id,
        reason: longReason,
      };

      const result = await rejectSuggestedDateUseCase.execute(params);

      expect(result.status).toBe(SuggestedDateStatus.REJECTED);

      // Verify long reason was saved
      const updatedSuggestedDate = await suggestedDateModel.findByPk(
        suggestedDate.id,
      );
      expect(updatedSuggestedDate?.rejectedReason).toBe(longReason);
      expect(updatedSuggestedDate?.rejectedReason?.length).toBeGreaterThan(500);
    });

    it('should reject multiple suggested dates in sequence', async () => {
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
          labelSuggestion: 'Date 1',
          status: SuggestedDateStatus.PENDING,
        },
      });

      const suggestedDate2 = await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-09-30',
          labelSuggestion: 'Date 2',
          status: SuggestedDateStatus.PENDING,
        },
      });

      const suggestedDate3 = await createSuggestedDocumentDate({
        data: {
          documentId: document.id,
          documentVersionId: version.id,
          suggestedDate: '2024-12-31',
          labelSuggestion: 'Date 3',
          status: SuggestedDateStatus.PENDING,
        },
      });

      // Reject all three in sequence
      const result1 = await rejectSuggestedDateUseCase.execute({
        suggestedDateId: suggestedDate1.id,
        organizationId: organization.id,
        reason: 'Reason 1',
      });
      expect(result1.status).toBe(SuggestedDateStatus.REJECTED);

      const result2 = await rejectSuggestedDateUseCase.execute({
        suggestedDateId: suggestedDate2.id,
        organizationId: organization.id,
        reason: 'Reason 2',
      });
      expect(result2.status).toBe(SuggestedDateStatus.REJECTED);

      const result3 = await rejectSuggestedDateUseCase.execute({
        suggestedDateId: suggestedDate3.id,
        organizationId: organization.id,
        reason: 'Reason 3',
      });
      expect(result3.status).toBe(SuggestedDateStatus.REJECTED);

      // Verify all were rejected with correct reasons
      const updated1 = await suggestedDateModel.findByPk(suggestedDate1.id);
      const updated2 = await suggestedDateModel.findByPk(suggestedDate2.id);
      const updated3 = await suggestedDateModel.findByPk(suggestedDate3.id);

      expect(updated1?.status).toBe(SuggestedDateStatus.REJECTED);
      expect(updated1?.rejectedReason).toBe('Reason 1');

      expect(updated2?.status).toBe(SuggestedDateStatus.REJECTED);
      expect(updated2?.rejectedReason).toBe('Reason 2');

      expect(updated3?.status).toBe(SuggestedDateStatus.REJECTED);
      expect(updated3?.rejectedReason).toBe('Reason 3');
    });
  });
});
