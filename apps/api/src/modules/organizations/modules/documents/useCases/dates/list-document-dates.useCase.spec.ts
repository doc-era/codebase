import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { Sequelize } from 'sequelize-typescript';
import { ListDocumentDatesUseCase } from './list-document-dates.useCase';
import Document from '../../../../../../database/models/document.model';
import DocumentDate from '../../../../../../database/models/document-date.model';
import User from '../../../../../../database/models/user.model';
import { createOrganization } from '../../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../../tests/factories/user.factory';
import { createDocument } from '../../../../../../../tests/factories/document.factory';
import { createDocumentDate } from '../../../../../../../tests/factories/documentDate.factory';
import { generateUniqueEmail } from '../../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../../tests/helpers/organization';
import { randomUUID } from 'node:crypto';

describe('ListDocumentDatesUseCase', () => {
  let module: TestingModule;
  let listDocumentDatesUseCase: ListDocumentDatesUseCase;
  let sequelize: Sequelize;
  let _documentModel: typeof Document;
  let _documentDateModel: typeof DocumentDate;
  let _userModel: typeof User;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [ListDocumentDatesUseCase],
    }).compile();

    listDocumentDatesUseCase = module.get<ListDocumentDatesUseCase>(
      ListDocumentDatesUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    _documentModel = sequelize.models.Document as typeof Document;
    _documentDateModel = sequelize.models.DocumentDate as typeof DocumentDate;
    _userModel = sequelize.models.User as typeof User;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should list dates for document with multiple dates', async () => {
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
      const _documentDates = await Promise.all([
        createDocumentDate({
          data: {
            documentId: document.id,
            label: 'Start Date',
            date: '2024-01-01' as any,
            createdByUserId: user.id,
          },
        }),
        createDocumentDate({
          data: {
            documentId: document.id,
            label: 'End Date',
            date: '2024-12-31' as any,
            createdByUserId: user.id,
          },
        }),
        createDocumentDate({
          data: {
            documentId: document.id,
            label: 'Review Date',
            date: '2024-06-15' as any,
            createdByUserId: user.id,
          },
        }),
      ]);

      const params = {
        organizationId: organization.id,
        documentId: document.id,
      };

      const result = await listDocumentDatesUseCase.execute(params);

      expect(result.dates).toHaveLength(3);
      expect(result.dates.every((d) => d.documentId === document.id)).toBe(
        true,
      );

      // Verify ordering: resolved ASC, then date ASC
      const dates = result.dates.map((d) => d.date);
      expect(dates).toEqual(['2024-01-01', '2024-06-15', '2024-12-31']); // Should be in date ascending order
    });

    it('should list empty results (no dates)', async () => {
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
      };

      const result = await listDocumentDatesUseCase.execute(params);

      expect(result.dates).toHaveLength(0);
    });

    it('should verify ordering: resolved ASC, then date ASC', async () => {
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

      // Create document dates with different resolved status
      const _documentDates = await Promise.all([
        createDocumentDate({
          data: {
            documentId: document.id,
            label: 'Resolved Date',
            date: '2024-12-31' as any,
            resolved: true,
            resolvedAt: new Date('2024-01-01'),
            resolvedByUserId: user.id,
            createdByUserId: user.id,
          },
        }),
        createDocumentDate({
          data: {
            documentId: document.id,
            label: 'Unresolved Date 1',
            date: '2024-06-15' as any,
            resolved: false,
            createdByUserId: user.id,
          },
        }),
        createDocumentDate({
          data: {
            documentId: document.id,
            label: 'Unresolved Date 2',
            date: '2024-01-01' as any,
            resolved: false,
            createdByUserId: user.id,
          },
        }),
      ]);

      const params = {
        organizationId: organization.id,
        documentId: document.id,
      };

      const result = await listDocumentDatesUseCase.execute(params);

      expect(result.dates).toHaveLength(3);

      // Should be ordered by resolved ASC (false first), then date ASC
      expect(result.dates[0].resolved).toBe(false);
      expect(result.dates[0].date).toBe('2024-01-01');
      expect(result.dates[1].resolved).toBe(false);
      expect(result.dates[1].date).toBe('2024-06-15');
      expect(result.dates[2].resolved).toBe(true);
      expect(result.dates[2].date).toBe('2024-12-31');
    });

    it('should verify resolved dates include resolvedBy user', async () => {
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

      const _documentDate = await createDocumentDate({
        data: {
          documentId: document.id,
          label: 'Resolved Date',
          date: '2024-12-31' as any,
          resolved: true,
          resolvedAt: new Date('2024-01-01'),
          resolvedByUserId: user.id,
          resolutionNotes: 'Task completed',
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
      };

      const result = await listDocumentDatesUseCase.execute(params);

      expect(result.dates).toHaveLength(1);
      expect(result.dates[0].resolved).toBe(true);
      expect(result.dates[0].resolvedAt).toBeDefined();
      expect(result.dates[0].resolvedBy).toBeDefined();
      expect(result.dates[0].resolvedBy?.id).toBe(user.id);
      expect(result.dates[0].resolvedBy?.firstName).toBe('John');
      expect(result.dates[0].resolvedBy?.lastName).toBe('Doe');
      expect(result.dates[0].resolutionNotes).toBe('Task completed');
    });

    it('should list with transaction support', async () => {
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

      const transaction = await sequelize.transaction();

      try {
        const params = {
          organizationId: organization.id,
          documentId: document.id,
        };

        const result = await listDocumentDatesUseCase.execute(
          params,
          transaction,
        );

        expect(result.dates).toHaveLength(1);
        expect(result.dates[0].id).toBe(documentDate.id);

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

      const params = {
        organizationId: organization.id,
        documentId: randomUUID(), // Non-existent document
      };

      await expect(
        listDocumentDatesUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.documents.notFound',
      });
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
      };

      await expect(
        listDocumentDatesUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.documents.notFound',
      });
    });
  });

  describe('Edge Cases', () => {
    it('should list with mix of resolved and unresolved dates', async () => {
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

      // Create mix of resolved and unresolved dates
      const _documentDates = await Promise.all([
        createDocumentDate({
          data: {
            documentId: document.id,
            label: 'Resolved Date 1',
            date: '2024-12-31' as any,
            resolved: true,
            resolvedAt: new Date('2024-01-01'),
            resolvedByUserId: user.id,
            createdByUserId: user.id,
          },
        }),
        createDocumentDate({
          data: {
            documentId: document.id,
            label: 'Unresolved Date 1',
            date: '2024-01-01' as any,
            resolved: false,
            createdByUserId: user.id,
          },
        }),
        createDocumentDate({
          data: {
            documentId: document.id,
            label: 'Resolved Date 2',
            date: '2024-06-15' as any,
            resolved: true,
            resolvedAt: new Date('2024-01-01'),
            resolvedByUserId: user.id,
            createdByUserId: user.id,
          },
        }),
        createDocumentDate({
          data: {
            documentId: document.id,
            label: 'Unresolved Date 2',
            date: '2024-03-15' as any,
            resolved: false,
            createdByUserId: user.id,
          },
        }),
      ]);

      const params = {
        organizationId: organization.id,
        documentId: document.id,
      };

      const result = await listDocumentDatesUseCase.execute(params);

      expect(result.dates).toHaveLength(4);

      // Should be ordered by resolved ASC (false first), then date ASC
      expect(result.dates[0].resolved).toBe(false);
      expect(result.dates[0].date).toBe('2024-01-01');
      expect(result.dates[1].resolved).toBe(false);
      expect(result.dates[1].date).toBe('2024-03-15');
      expect(result.dates[2].resolved).toBe(true);
      expect(result.dates[2].date).toBe('2024-06-15');
      expect(result.dates[3].resolved).toBe(true);
      expect(result.dates[3].date).toBe('2024-12-31');
    });

    it('should list with special characters in labels', async () => {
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
      const _documentDate = await createDocumentDate({
        data: {
          documentId: document.id,
          label: specialLabel,
          date: '2024-12-31' as any,
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
      };

      const result = await listDocumentDatesUseCase.execute(params);

      expect(result.dates).toHaveLength(1);
      expect(result.dates[0].label).toBe(specialLabel);
    });

    it('should handle dates with different createdBy users', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user1 = await createUser({
        data: {
          email: generateUniqueEmail('user1'),
          firstName: 'John',
          lastName: 'Doe',
        },
      });

      const user2 = await createUser({
        data: {
          email: generateUniqueEmail('user2'),
          firstName: 'Jane',
          lastName: 'Smith',
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user1.id,
        },
      });

      // Create document dates with different createdBy users
      const _documentDates = await Promise.all([
        createDocumentDate({
          data: {
            documentId: document.id,
            label: 'Date by User 1',
            date: '2024-01-01' as any,
            createdByUserId: user1.id,
          },
        }),
        createDocumentDate({
          data: {
            documentId: document.id,
            label: 'Date by User 2',
            date: '2024-06-15' as any,
            createdByUserId: user2.id,
          },
        }),
      ]);

      const params = {
        organizationId: organization.id,
        documentId: document.id,
      };

      const result = await listDocumentDatesUseCase.execute(params);

      expect(result.dates).toHaveLength(2);

      // Verify createdBy users are loaded correctly
      const user1Date = result.dates.find((d) => d.label === 'Date by User 1');
      const user2Date = result.dates.find((d) => d.label === 'Date by User 2');

      expect(user1Date?.createdBy.id).toBe(user1.id);
      expect(user1Date?.createdBy.firstName).toBe('John');
      expect(user1Date?.createdBy.lastName).toBe('Doe');

      expect(user2Date?.createdBy.id).toBe(user2.id);
      expect(user2Date?.createdBy.firstName).toBe('Jane');
      expect(user2Date?.createdBy.lastName).toBe('Smith');
    });

    it('should handle dates with different resolvedBy users', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user1 = await createUser({
        data: {
          email: generateUniqueEmail('user1'),
          firstName: 'John',
          lastName: 'Doe',
        },
      });

      const user2 = await createUser({
        data: {
          email: generateUniqueEmail('user2'),
          firstName: 'Jane',
          lastName: 'Smith',
        },
      });

      const document = await createDocument({
        data: {
          organizationId: organization.id,
          name: 'Test Document',
          createdByUserId: user1.id,
        },
      });

      // Create resolved document dates with different resolvedBy users
      const _documentDates = await Promise.all([
        createDocumentDate({
          data: {
            documentId: document.id,
            label: 'Date resolved by User 1',
            date: '2024-01-01' as any,
            resolved: true,
            resolvedAt: new Date('2024-01-01'),
            resolvedByUserId: user1.id,
            createdByUserId: user1.id,
          },
        }),
        createDocumentDate({
          data: {
            documentId: document.id,
            label: 'Date resolved by User 2',
            date: '2024-06-15' as any,
            resolved: true,
            resolvedAt: new Date('2024-01-01'),
            resolvedByUserId: user2.id,
            createdByUserId: user1.id,
          },
        }),
      ]);

      const params = {
        organizationId: organization.id,
        documentId: document.id,
      };

      const result = await listDocumentDatesUseCase.execute(params);

      expect(result.dates).toHaveLength(2);

      // Verify resolvedBy users are loaded correctly
      const user1ResolvedDate = result.dates.find(
        (d) => d.label === 'Date resolved by User 1',
      );
      const user2ResolvedDate = result.dates.find(
        (d) => d.label === 'Date resolved by User 2',
      );

      expect(user1ResolvedDate?.resolvedBy?.id).toBe(user1.id);
      expect(user1ResolvedDate?.resolvedBy?.firstName).toBe('John');
      expect(user1ResolvedDate?.resolvedBy?.lastName).toBe('Doe');

      expect(user2ResolvedDate?.resolvedBy?.id).toBe(user2.id);
      expect(user2ResolvedDate?.resolvedBy?.firstName).toBe('Jane');
      expect(user2ResolvedDate?.resolvedBy?.lastName).toBe('Smith');
    });

    it('should handle dates with resolution notes', async () => {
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

      const resolutionNotes =
        'Task completed successfully with all requirements met';
      const _documentDate = await createDocumentDate({
        data: {
          documentId: document.id,
          label: 'Resolved Date',
          date: '2024-12-31' as any,
          resolved: true,
          resolvedAt: new Date('2024-01-01'),
          resolvedByUserId: user.id,
          resolutionNotes,
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
      };

      const result = await listDocumentDatesUseCase.execute(params);

      expect(result.dates).toHaveLength(1);
      expect(result.dates[0].resolved).toBe(true);
      expect(result.dates[0].resolutionNotes).toBe(resolutionNotes);
    });
  });
});
