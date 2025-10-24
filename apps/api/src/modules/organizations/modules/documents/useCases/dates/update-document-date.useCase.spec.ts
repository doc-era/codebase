import { Test, TestingModule } from '@nestjs/testing';
import { Sequelize } from 'sequelize-typescript';
import { AppModule } from '../../../../../../app.module';
import { UpdateDocumentDateUseCase } from './update-document-date.useCase';
import DocumentDate from '../../../../../../database/models/document-date.model';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createDocument } from '../../../../../../../tests/factories/document.factory';
import { createDocumentDate } from '../../../../../../../tests/factories/documentDate.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { randomUUID } from 'node:crypto';

describe('UpdateDocumentDateUseCase', () => {
  let module: TestingModule;
  let updateDocumentDateUseCase: UpdateDocumentDateUseCase;
  let sequelize: Sequelize;

  let documentDateModel: typeof DocumentDate;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    updateDocumentDateUseCase = module.get<UpdateDocumentDateUseCase>(
      UpdateDocumentDateUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);

    documentDateModel = sequelize.models.DocumentDate as typeof DocumentDate;
  });

  afterEach(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should update label only', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const documentDate = await createDocumentDate({
        data: {
          documentId: document.id,
          label: 'Original Label',
          date: '2024-12-31' as any,
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
        label: 'Updated Label',
      };

      const result = await updateDocumentDateUseCase.execute(params);

      expect(result.id).toBe(documentDate.id);
      expect(result.documentId).toBe(document.id);
      expect(result.label).toBe('Updated Label');
      expect(result.date).toBe('2024-12-31'); // Should remain unchanged
      expect(result.createdBy.id).toBe(user.id);

      // Verify document date was updated in database
      const updatedDocumentDate = await documentDateModel.findByPk(
        documentDate.id,
      );
      expect(updatedDocumentDate?.label).toBe('Updated Label');
      expect(updatedDocumentDate?.date).toBe('2024-12-31');
    });

    it('should update date only', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const documentDate = await createDocumentDate({
        data: {
          documentId: document.id,
          label: 'Important Date',
          date: '2024-12-31' as any,
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
        date: '2024-06-15',
      };

      const result = await updateDocumentDateUseCase.execute(params);

      expect(result.id).toBe(documentDate.id);
      expect(result.documentId).toBe(document.id);
      expect(result.label).toBe('Important Date'); // Should remain unchanged
      expect(result.date).toBe('2024-06-15');
      expect(result.createdBy.id).toBe(user.id);

      // Verify document date was updated in database
      const updatedDocumentDate = await documentDateModel.findByPk(
        documentDate.id,
      );
      expect(updatedDocumentDate?.label).toBe('Important Date');
      expect(updatedDocumentDate?.date).toBe('2024-06-15');
    });

    it('should update both label and date', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const documentDate = await createDocumentDate({
        data: {
          documentId: document.id,
          label: 'Original Label',
          date: '2024-12-31' as any,
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
        label: 'Updated Label',
        date: '2024-06-15',
      };

      const result = await updateDocumentDateUseCase.execute(params);

      expect(result.id).toBe(documentDate.id);
      expect(result.documentId).toBe(document.id);
      expect(result.label).toBe('Updated Label');
      expect(result.date).toBe('2024-06-15');
      expect(result.createdBy.id).toBe(user.id);

      // Verify document date was updated in database
      const updatedDocumentDate = await documentDateModel.findByPk(
        documentDate.id,
      );
      expect(updatedDocumentDate?.label).toBe('Updated Label');
      expect(updatedDocumentDate?.date).toBe('2024-06-15');
    });

    it('should handle update with no changes', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const documentDate = await createDocumentDate({
        data: {
          documentId: document.id,
          label: 'Important Date',
          date: '2024-12-31' as any,
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
        // No changes provided
      };

      const result = await updateDocumentDateUseCase.execute(params);

      expect(result.id).toBe(documentDate.id);
      expect(result.documentId).toBe(document.id);
      expect(result.label).toBe('Important Date');
      expect(result.date).toBe('2024-12-31');
      expect(result.createdBy.id).toBe(user.id);

      // Verify document date remains unchanged
      const updatedDocumentDate = await documentDateModel.findByPk(
        documentDate.id,
      );
      expect(updatedDocumentDate?.label).toBe('Important Date');
      expect(updatedDocumentDate?.date).toBe('2024-12-31');
    });

    it('should work with transaction', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const documentDate = await createDocumentDate({
        data: {
          documentId: document.id,
          label: 'Original Label',
          date: '2024-12-31' as any,
          createdByUserId: user.id,
        },
      });

      const transaction = await sequelize.transaction();

      try {
        const params = {
          organizationId: organization.id,
          documentId: document.id,
          dateId: documentDate.id,
          label: 'Transaction Updated Label',
          date: '2024-06-15',
        };

        const result = await updateDocumentDateUseCase.execute(
          params,
          transaction,
        );

        expect(result.label).toBe('Transaction Updated Label');
        expect(result.date).toBe('2024-06-15');

        // Verify document date was updated
        const updatedDocumentDate = await documentDateModel.findByPk(
          documentDate.id,
          { transaction },
        );
        expect(updatedDocumentDate?.label).toBe('Transaction Updated Label');
        expect(updatedDocumentDate?.date).toBe('2024-06-15');

        await transaction.commit();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
    });
  });

  describe('Failure Cases', () => {
    it('should throw error when document not found', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const documentDate = await createDocumentDate({
        data: {
          documentId: randomUUID(),
          label: 'Important Date',
          date: '2024-12-31' as any,
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        documentId: randomUUID(), // Non-existent document
        dateId: documentDate.id,
        label: 'Updated Label',
      };

      await expect(updateDocumentDateUseCase.execute(params)).rejects.toThrow(
        'Documento não encontrado',
      );
    });

    it('should throw error when document not in organization', async () => {
      const organization1 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const organization2 = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const document = await createDocument({
        data: {
          organizationId: organization1.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const documentDate = await createDocumentDate({
        data: {
          documentId: document.id,
          label: 'Important Date',
          date: '2024-12-31' as any,
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization2.id, // Different organization
        documentId: document.id,
        dateId: documentDate.id,
        label: 'Updated Label',
      };

      await expect(updateDocumentDateUseCase.execute(params)).rejects.toThrow(
        'Documento não encontrado',
      );
    });

    it('should throw error when document date not found', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: randomUUID(), // Non-existent document date
        label: 'Updated Label',
      };

      await expect(updateDocumentDateUseCase.execute(params)).rejects.toThrow(
        'Data do documento não encontrada',
      );
    });

    it('should throw error when document date not in document', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const document1 = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document 1',
          createdByUserId: user.id,
        },
      });

      const document2 = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document 2',
          createdByUserId: user.id,
        },
      });

      const documentDate = await createDocumentDate({
        data: {
          documentId: document1.id,
          label: 'Important Date',
          date: '2024-12-31' as any,
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        documentId: document2.id, // Different document
        dateId: documentDate.id,
        label: 'Updated Label',
      };

      await expect(updateDocumentDateUseCase.execute(params)).rejects.toThrow(
        'Data do documento não encontrada',
      );
    });
  });

  describe('Edge Cases', () => {
    it('should update with special characters', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const documentDate = await createDocumentDate({
        data: {
          documentId: document.id,
          label: 'Original Label',
          date: '2024-12-31' as any,
          createdByUserId: user.id,
        },
      });

      const specialLabel =
        'Data & Especial: @#$%^&*() - Unicode: ção, ñ, émojis 🚀';
      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
        label: specialLabel,
      };

      const result = await updateDocumentDateUseCase.execute(params);

      expect(result.label).toBe(specialLabel);

      const updatedDocumentDate = await documentDateModel.findByPk(
        documentDate.id,
      );
      expect(updatedDocumentDate?.label).toBe(specialLabel);
    });

    it('should update to same values', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const documentDate = await createDocumentDate({
        data: {
          documentId: document.id,
          label: 'Important Date',
          date: '2024-12-31' as any,
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
        label: 'Important Date', // Same value
        date: '2024-12-31', // Same value
      };

      const result = await updateDocumentDateUseCase.execute(params);

      expect(result.label).toBe('Important Date');
      expect(result.date).toBe('2024-12-31');

      const updatedDocumentDate = await documentDateModel.findByPk(
        documentDate.id,
      );
      expect(updatedDocumentDate?.label).toBe('Important Date');
      expect(updatedDocumentDate?.date).toBe('2024-12-31');
    });

    it('should handle concurrent updates', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const documentDate = await createDocumentDate({
        data: {
          documentId: document.id,
          label: 'Original Label',
          date: '2024-12-31' as any,
          createdByUserId: user.id,
        },
      });

      // Create multiple updates concurrently
      const results = await Promise.all(
        Array.from({ length: 3 }, (_, i) => {
          const params = {
            organizationId: organization.id,
            documentId: document.id,
            dateId: documentDate.id,
            label: `Concurrent Update ${i + 1}`,
            date: `2024-${String(i + 1).padStart(2, '0')}-01`,
          };

          return updateDocumentDateUseCase.execute(params);
        }),
      );

      expect(results).toHaveLength(3);

      // Verify final state (last update should win)
      const finalDocumentDate = await documentDateModel.findByPk(
        documentDate.id,
      );
      expect(finalDocumentDate).toBeDefined();
    });

    it('should handle different date formats', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const documentDate = await createDocumentDate({
        data: {
          documentId: document.id,
          label: 'Important Date',
          date: '2024-12-31' as any,
          createdByUserId: user.id,
        },
      });

      const dateFormats = [
        '2024-01-01',
        '2024-06-15',
        '2024-02-29', // Leap year
        '2025-12-31',
      ];

      for (const dateFormat of dateFormats) {
        const params = {
          organizationId: organization.id,
          documentId: document.id,
          dateId: documentDate.id,
          date: dateFormat,
        };

        const result = await updateDocumentDateUseCase.execute(params);

        expect(result.date).toBe(dateFormat);

        const updatedDocumentDate = await documentDateModel.findByPk(
          documentDate.id,
        );
        expect(updatedDocumentDate?.date).toBe(dateFormat);
      }
    });

    it('should handle long labels', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const documentDate = await createDocumentDate({
        data: {
          documentId: document.id,
          label: 'Original Label',
          date: '2024-12-31' as any,
          createdByUserId: user.id,
        },
      });

      const longLabel = 'A'.repeat(255); // Very long label
      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
        label: longLabel,
      };

      const result = await updateDocumentDateUseCase.execute(params);

      expect(result.label).toBe(longLabel);

      const updatedDocumentDate = await documentDateModel.findByPk(
        documentDate.id,
      );
      expect(updatedDocumentDate?.label).toBe(longLabel);
    });

    it('should handle transaction rollback on error', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user.id,
        },
      });

      const documentDate = await createDocumentDate({
        data: {
          documentId: document.id,
          label: 'Original Label',
          date: '2024-12-31' as any,
          createdByUserId: user.id,
        },
      });

      const transaction = await sequelize.transaction();

      try {
        const params = {
          organizationId: organization.id,
          documentId: document.id,
          dateId: randomUUID(), // Non-existent document date
          label: 'Updated Label',
        };

        await updateDocumentDateUseCase.execute(params, transaction);
      } catch {
        await transaction.rollback();
      }

      // Verify document date was not updated
      const unchangedDocumentDate = await documentDateModel.findByPk(
        documentDate.id,
      );
      expect(unchangedDocumentDate?.label).toBe('Original Label');
      expect(unchangedDocumentDate?.date).toBe('2024-12-31');
    });
  });
});
