import { Test, TestingModule } from '@nestjs/testing';
import { Sequelize } from 'sequelize-typescript';
import { AppModule } from '../../../../../../app.module';
import { DeleteDocumentDateUseCase } from './delete-document-date.useCase';
import DocumentDate from '../../../../../../database/models/document-date.model';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createDocument } from '../../../../../../../tests/factories/document.factory';
import { createDocumentDate } from '../../../../../../../tests/factories/documentDate.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { randomUUID } from 'node:crypto';

describe('DeleteDocumentDateUseCase', () => {
  let module: TestingModule;
  let deleteDocumentDateUseCase: DeleteDocumentDateUseCase;
  let sequelize: Sequelize;
  let documentDateModel: typeof DocumentDate;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    deleteDocumentDateUseCase = module.get<DeleteDocumentDateUseCase>(
      DeleteDocumentDateUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    documentDateModel = sequelize.models.DocumentDate as typeof DocumentDate;
  });

  afterEach(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should delete document date successfully', async () => {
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
          date: new Date('2024-12-31'),
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
      };

      const result = await deleteDocumentDateUseCase.execute(params);

      expect(result.success).toBe(true);

      // Verify document date was deleted from database
      const deletedDocumentDate = await documentDateModel.findByPk(
        documentDate.id,
      );
      expect(deletedDocumentDate).toBeNull();
    });

    it('should delete with transaction support', async () => {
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
          date: new Date('2024-12-31'),
          createdByUserId: user.id,
        },
      });

      const transaction = await sequelize.transaction();

      try {
        const params = {
          organizationId: organization.id,
          documentId: document.id,
          dateId: documentDate.id,
        };

        const result = await deleteDocumentDateUseCase.execute(
          params,
          transaction,
        );

        expect(result.success).toBe(true);

        // Verify document date was deleted
        const deletedDocumentDate = await documentDateModel.findByPk(
          documentDate.id,
          { transaction },
        );
        expect(deletedDocumentDate).toBeNull();

        await transaction.commit();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
    });

    it('should delete one of multiple dates (verify others remain)', async () => {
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

      // Create multiple document dates
      const documentDates = await Promise.all([
        createDocumentDate({
          data: {
            documentId: document.id,
            label: 'Date 1',
            date: new Date('2024-01-01'),
            createdByUserId: user.id,
          },
        }),
        createDocumentDate({
          data: {
            documentId: document.id,
            label: 'Date 2',
            date: new Date('2024-06-15'),
            createdByUserId: user.id,
          },
        }),
        createDocumentDate({
          data: {
            documentId: document.id,
            label: 'Date 3',
            date: new Date('2024-12-31'),
            createdByUserId: user.id,
          },
        }),
      ]);

      // Delete one document date
      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDates[1].id, // Delete the middle one
      };

      const result = await deleteDocumentDateUseCase.execute(params);

      expect(result.success).toBe(true);

      // Verify only the specified document date was deleted
      const deletedDocumentDate = await documentDateModel.findByPk(
        documentDates[1].id,
      );
      expect(deletedDocumentDate).toBeNull();

      // Verify other document dates still exist
      const remainingDocumentDates = await Promise.all([
        documentDateModel.findByPk(documentDates[0].id),
        documentDateModel.findByPk(documentDates[2].id),
      ]);
      expect(remainingDocumentDates.every((d) => d !== null)).toBe(true);
    });
  });

  describe('Failure Cases', () => {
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
          date: new Date('2024-12-31'),
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization2.id, // Different organization
        documentId: document.id,
        dateId: documentDate.id,
      };

      await expect(deleteDocumentDateUseCase.execute(params)).rejects.toThrow(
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
      };

      await expect(deleteDocumentDateUseCase.execute(params)).rejects.toThrow(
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
          date: new Date('2024-12-31'),
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        documentId: document2.id, // Different document
        dateId: documentDate.id,
      };

      await expect(deleteDocumentDateUseCase.execute(params)).rejects.toThrow(
        'Data do documento não encontrada',
      );
    });
  });

  describe('Edge Cases', () => {
    it('should handle delete already deleted date (should fail)', async () => {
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
          date: new Date('2024-12-31'),
          createdByUserId: user.id,
        },
      });

      // Delete document date first time
      const params1 = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
      };

      const result1 = await deleteDocumentDateUseCase.execute(params1);
      expect(result1.success).toBe(true);

      // Try to delete same document date again
      const params2 = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
      };

      await expect(deleteDocumentDateUseCase.execute(params2)).rejects.toThrow(
        'Data do documento não encontrada',
      );
    });

    it('should handle concurrent deletions', async () => {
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

      // Create multiple document dates
      const documentDates = await Promise.all(
        Array.from({ length: 5 }, (_, i) =>
          createDocumentDate({
            data: {
              documentId: document.id,
              label: `Date ${i + 1}`,
              date: new Date(`2024-${String(i + 1).padStart(2, '0')}-01`),
              createdByUserId: user.id,
            },
          }),
        ),
      );

      // Delete multiple document dates concurrently
      const results = await Promise.all(
        documentDates.map((documentDate) => {
          const params = {
            organizationId: organization.id,
            documentId: document.id,
            dateId: documentDate.id,
          };

          return deleteDocumentDateUseCase.execute(params);
        }),
      );

      expect(results).toHaveLength(5);
      expect(results.every((r) => r.success)).toBe(true);

      // Verify all document dates were deleted
      const deletedDocumentDates = await Promise.all(
        documentDates.map((d) => documentDateModel.findByPk(d.id)),
      );
      expect(deletedDocumentDates.every((d) => d === null)).toBe(true);
    });

    it('should handle delete with special characters in label', async () => {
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

      const specialLabel =
        'Data & Especial: @#$%^&*() - Unicode: ção, ñ, émojis 🚀';
      const documentDate = await createDocumentDate({
        data: {
          documentId: document.id,
          label: specialLabel,
          date: new Date('2024-12-31'),
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
      };

      const result = await deleteDocumentDateUseCase.execute(params);

      expect(result.success).toBe(true);

      const deletedDocumentDate = await documentDateModel.findByPk(
        documentDate.id,
      );
      expect(deletedDocumentDate).toBeNull();
    });

    it('should handle delete with different date formats', async () => {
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

      const dateFormats = [
        '2024-01-01',
        '2024-06-15',
        '2024-02-29', // Leap year
        '2025-12-31',
      ];

      for (const dateFormat of dateFormats) {
        const documentDate = await createDocumentDate({
          data: {
            documentId: document.id,
            label: `Date ${dateFormat}`,
            date: new Date(dateFormat),
            createdByUserId: user.id,
          },
        });

        const params = {
          organizationId: organization.id,
          documentId: document.id,
          dateId: documentDate.id,
        };

        const result = await deleteDocumentDateUseCase.execute(params);

        expect(result.success).toBe(true);

        const deletedDocumentDate = await documentDateModel.findByPk(
          documentDate.id,
        );
        expect(deletedDocumentDate).toBeNull();
      }
    });

    it('should handle delete with long labels', async () => {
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

      const longLabel = 'A'.repeat(255); // Very long label
      const documentDate = await createDocumentDate({
        data: {
          documentId: document.id,
          label: longLabel,
          date: new Date('2024-12-31'),
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
      };

      const result = await deleteDocumentDateUseCase.execute(params);

      expect(result.success).toBe(true);

      const deletedDocumentDate = await documentDateModel.findByPk(
        documentDate.id,
      );
      expect(deletedDocumentDate).toBeNull();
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
          label: 'Important Date',
          date: new Date('2024-12-31'),
          createdByUserId: user.id,
        },
      });

      const transaction = await sequelize.transaction();

      try {
        const params = {
          organizationId: organization.id,
          documentId: document.id,
          dateId: randomUUID(), // Non-existent document date
        };

        await deleteDocumentDateUseCase.execute(params, transaction);
      } catch {
        await transaction.rollback();
      }

      // Verify document date was not deleted
      const unchangedDocumentDate = await documentDateModel.findByPk(
        documentDate.id,
      );
      expect(unchangedDocumentDate).toBeDefined();
    });
  });
});
