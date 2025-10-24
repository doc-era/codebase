import { Test, TestingModule } from '@nestjs/testing';
import { Sequelize } from 'sequelize-typescript';
import { AppModule } from '../../../../../../app.module';
import { CreateDocumentDateUseCase } from './create-document-date.useCase';
import DocumentDate from '../../../../../../database/models/document-date.model';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createDocument } from '../../../../../../../tests/factories/document.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { randomUUID } from 'node:crypto';

describe('CreateDocumentDateUseCase', () => {
  let module: TestingModule;
  let createDocumentDateUseCase: CreateDocumentDateUseCase;
  let sequelize: Sequelize;

  let documentDateModel: typeof DocumentDate;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    createDocumentDateUseCase = module.get<CreateDocumentDateUseCase>(
      CreateDocumentDateUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);

    documentDateModel = sequelize.models.DocumentDate as typeof DocumentDate;
  });

  afterEach(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should create document date with valid data', async () => {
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
        label: 'Important Date',
        date: '2024-12-31',
        createdByUserId: user.id,
      };

      const result = await createDocumentDateUseCase.execute(params);

      expect(result.id).toBeDefined();
      expect(result.documentId).toBe(document.id);
      expect(result.label).toBe('Important Date');
      expect(result.date).toBe('2024-12-31');
      expect(result.createdBy.id).toBe(user.id);
      expect(result.createdBy.firstName).toBe(user.firstName);
      expect(result.createdBy.lastName).toBe(user.lastName);
      expect(result.createdAt).toBeDefined();

      // Verify document date was created in database
      const documentDate = await documentDateModel.findByPk(result.id);
      expect(documentDate).toBeDefined();
      expect(documentDate?.documentId).toBe(document.id);
      expect(documentDate?.label).toBe('Important Date');
      expect(documentDate?.date).toBe('2024-12-31');
      expect(documentDate?.createdByUserId).toBe(user.id);
    });

    it('should create document date with transaction support', async () => {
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

      const transaction = await sequelize.transaction();

      try {
        const params = {
          organizationId: organization.id,
          documentId: document.id,
          label: 'Transaction Date',
          date: '2024-12-31',
          createdByUserId: user.id,
        };

        const result = await createDocumentDateUseCase.execute(
          params,
          transaction,
        );

        expect(result.id).toBeDefined();
        expect(result.label).toBe('Transaction Date');

        // Verify document date was created
        const documentDate = await documentDateModel.findByPk(result.id, {
          transaction,
        });
        expect(documentDate).toBeDefined();

        await transaction.commit();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
    });

    it('should create multiple dates for same document', async () => {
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

      const dates = [
        { label: 'Start Date', date: '2024-01-01' },
        { label: 'End Date', date: '2024-12-31' },
        { label: 'Review Date', date: '2024-06-15' },
      ];

      const results = await Promise.all(
        dates.map((dateData) =>
          createDocumentDateUseCase.execute({
            organizationId: organization.id,
            documentId: document.id,
            label: dateData.label,
            date: dateData.date,
            createdByUserId: user.id,
          }),
        ),
      );

      expect(results).toHaveLength(3);
      expect(results.every((r) => r.documentId === document.id)).toBe(true);

      // Verify all dates were created
      const documentDates = await documentDateModel.findAll({
        where: { documentId: document.id },
      });
      expect(documentDates).toHaveLength(3);
    });

    it('should verify createdBy user is loaded correctly', async () => {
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
        label: 'Important Date',
        date: '2024-12-31',
        createdByUserId: user.id,
      };

      const result = await createDocumentDateUseCase.execute(params);

      expect(result.createdBy.id).toBe(user.id);
      expect(result.createdBy.firstName).toBe('John');
      expect(result.createdBy.lastName).toBe('Doe');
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

      const params = {
        organizationId: organization.id,
        documentId: randomUUID(), // Non-existent document
        label: 'Important Date',
        date: '2024-12-31',
        createdByUserId: user.id,
      };

      await expect(createDocumentDateUseCase.execute(params)).rejects.toThrow(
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

      const params = {
        organizationId: organization2.id, // Different organization
        documentId: document.id,
        label: 'Important Date',
        date: '2024-12-31',
        createdByUserId: user.id,
      };

      await expect(createDocumentDateUseCase.execute(params)).rejects.toThrow(
        'Documento não encontrado',
      );
    });
  });

  describe('Edge Cases', () => {
    it('should create with special characters in label', async () => {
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
      const params = {
        organizationId: organization.id,
        documentId: document.id,
        label: specialLabel,
        date: '2024-12-31',
        createdByUserId: user.id,
      };

      const result = await createDocumentDateUseCase.execute(params);

      expect(result.label).toBe(specialLabel);

      const documentDate = await documentDateModel.findByPk(result.id);
      expect(documentDate?.label).toBe(specialLabel);
    });

    it('should create with past dates', async () => {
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

      const pastDate = '2020-01-01';
      const params = {
        organizationId: organization.id,
        documentId: document.id,
        label: 'Past Date',
        date: pastDate,
        createdByUserId: user.id,
      };

      const result = await createDocumentDateUseCase.execute(params);

      expect(result.date).toBe(pastDate);

      const documentDate = await documentDateModel.findByPk(result.id);
      expect(documentDate?.date).toBe(pastDate);
    });

    it('should create with future dates', async () => {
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

      const futureDate = '2030-12-31';
      const params = {
        organizationId: organization.id,
        documentId: document.id,
        label: 'Future Date',
        date: futureDate,
        createdByUserId: user.id,
      };

      const result = await createDocumentDateUseCase.execute(params);

      expect(result.date).toBe(futureDate);

      const documentDate = await documentDateModel.findByPk(result.id);
      expect(documentDate?.date).toBe(futureDate);
    });

    it('should handle concurrent date creation', async () => {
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

      // Create multiple dates concurrently
      const results = await Promise.all(
        Array.from({ length: 5 }, (_, i) => {
          const params = {
            organizationId: organization.id,
            documentId: document.id,
            label: `Concurrent Date ${i + 1}`,
            date: `2024-${String(i + 1).padStart(2, '0')}-01`,
            createdByUserId: user.id,
          };

          return createDocumentDateUseCase.execute(params);
        }),
      );

      expect(results).toHaveLength(5);
      expect(results.every((r) => r.documentId === document.id)).toBe(true);

      // Verify all dates were created
      const documentDates = await documentDateModel.findAll({
        where: { documentId: document.id },
      });
      expect(documentDates).toHaveLength(5);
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

      const dateFormats = [
        '2024-01-01',
        '2024-12-31',
        '2024-06-15',
        '2024-02-29', // Leap year
      ];

      for (const dateFormat of dateFormats) {
        const params = {
          organizationId: organization.id,
          documentId: document.id,
          label: `Date ${dateFormat}`,
          date: dateFormat,
          createdByUserId: user.id,
        };

        const result = await createDocumentDateUseCase.execute(params);

        expect(result.date).toBe(dateFormat);

        const documentDate = await documentDateModel.findByPk(result.id);
        expect(documentDate?.date).toBe(dateFormat);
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

      const longLabel = 'A'.repeat(255); // Very long label
      const params = {
        organizationId: organization.id,
        documentId: document.id,
        label: longLabel,
        date: '2024-12-31',
        createdByUserId: user.id,
      };

      const result = await createDocumentDateUseCase.execute(params);

      expect(result.label).toBe(longLabel);

      const documentDate = await documentDateModel.findByPk(result.id);
      expect(documentDate?.label).toBe(longLabel);
    });

    it('should handle transaction rollback on error', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const countBefore = await documentDateModel.count();

      const transaction = await sequelize.transaction();

      try {
        const params = {
          organizationId: organization.id,
          documentId: randomUUID(), // Non-existent document
          label: 'Important Date',
          date: '2024-12-31',
          createdByUserId: user.id,
        };

        await createDocumentDateUseCase.execute(params, transaction);
      } catch {
        await transaction.rollback();
      }

      // Verify no document dates were created
      const countAfter = await documentDateModel.count();
      expect(countAfter).toBe(countBefore);
    });
  });
});
