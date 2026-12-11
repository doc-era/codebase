import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../../tests/utils/createTestModule';
import { Sequelize } from 'sequelize-typescript';
import { ResolveDocumentDateUseCase } from './resolve-document-date.useCase';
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

describe('ResolveDocumentDateUseCase', () => {
  let module: TestingModule;
  let resolveDocumentDateUseCase: ResolveDocumentDateUseCase;
  let sequelize: Sequelize;
  let _documentModel: typeof Document;
  let documentDateModel: typeof DocumentDate;
  let _userModel: typeof User;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [ResolveDocumentDateUseCase],
    }).compile();

    resolveDocumentDateUseCase = module.get<ResolveDocumentDateUseCase>(
      ResolveDocumentDateUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    _documentModel = sequelize.models.Document as typeof Document;
    documentDateModel = sequelize.models.DocumentDate as typeof DocumentDate;
    _userModel = sequelize.models.User as typeof User;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should resolve date (resolved=true) with notes', async () => {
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
          resolved: false,
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
        resolved: true,
        resolutionNotes: 'Task completed successfully',
        resolvedByUserId: user.id,
      };

      const result = await resolveDocumentDateUseCase.execute(params);

      expect(result.id).toBe(documentDate.id);
      expect(result.documentId).toBe(document.id);
      expect(result.label).toBe('Important Date');
      expect(result.date).toBe('2024-12-31');
      expect(result.resolved).toBe(true);
      expect(result.resolvedAt).toBeDefined();
      expect(result.resolvedBy).toBeDefined();
      expect(result.resolvedBy?.id).toBe(user.id);
      expect(result.resolutionNotes).toBe('Task completed successfully');
      expect(result.createdBy.id).toBe(user.id);

      // Verify document date was updated in database
      const updatedDocumentDate = await documentDateModel.findByPk(
        documentDate.id,
      );
      expect(updatedDocumentDate?.resolved).toBe(true);
      expect(updatedDocumentDate?.resolvedAt).toBeDefined();
      expect(updatedDocumentDate?.resolvedByUserId).toBe(user.id);
      expect(updatedDocumentDate?.resolutionNotes).toBe(
        'Task completed successfully',
      );
    });

    it('should resolve date without notes', async () => {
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
          resolved: false,
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
        resolved: true,
        resolvedByUserId: user.id,
      };

      const result = await resolveDocumentDateUseCase.execute(params);

      expect(result.id).toBe(documentDate.id);
      expect(result.resolved).toBe(true);
      expect(result.resolvedAt).toBeDefined();
      expect(result.resolvedBy?.id).toBe(user.id);
      expect(result.resolutionNotes).toBeUndefined();

      // Verify document date was updated in database
      const updatedDocumentDate = await documentDateModel.findByPk(
        documentDate.id,
      );
      expect(updatedDocumentDate?.resolved).toBe(true);
      expect(updatedDocumentDate?.resolvedAt).toBeDefined();
      expect(updatedDocumentDate?.resolvedByUserId).toBe(user.id);
      expect(updatedDocumentDate?.resolutionNotes).toBeNull();
    });

    it('should unresolve date (resolved=false) - clears all resolution fields', async () => {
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
        dateId: documentDate.id,
        resolved: false,
        resolvedByUserId: user.id,
      };

      const result = await resolveDocumentDateUseCase.execute(params);

      expect(result.id).toBe(documentDate.id);
      expect(result.resolved).toBe(false);
      expect(result.resolvedAt).toBeUndefined();
      expect(result.resolvedBy).toBeUndefined();
      expect(result.resolutionNotes).toBeUndefined();

      // Verify document date was updated in database
      const updatedDocumentDate = await documentDateModel.findByPk(
        documentDate.id,
      );
      expect(updatedDocumentDate?.resolved).toBe(false);
      expect(updatedDocumentDate?.resolvedAt).toBeNull();
      expect(updatedDocumentDate?.resolvedByUserId).toBeNull();
      expect(updatedDocumentDate?.resolutionNotes).toBeNull();
    });

    it('should verify resolvedBy user is loaded correctly', async () => {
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

      const documentDate = await createDocumentDate({
        data: {
          documentId: document.id,
          label: 'Important Date',
          date: '2024-12-31' as any,
          resolved: false,
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
        resolved: true,
        resolutionNotes: 'Task completed',
        resolvedByUserId: user.id,
      };

      const result = await resolveDocumentDateUseCase.execute(params);

      expect(result.resolvedBy?.id).toBe(user.id);
      expect(result.resolvedBy?.firstName).toBe('John');
      expect(result.resolvedBy?.lastName).toBe('Doe');
    });

    it('should resolve with transaction support', async () => {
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
          resolved: false,
          createdByUserId: user.id,
        },
      });

      const transaction = await sequelize.transaction();

      try {
        const params = {
          organizationId: organization.id,
          documentId: document.id,
          dateId: documentDate.id,
          resolved: true,
          resolutionNotes: 'Task completed',
          resolvedByUserId: user.id,
        };

        const result = await resolveDocumentDateUseCase.execute(
          params,
          transaction,
        );

        expect(result.resolved).toBe(true);
        expect(result.resolvedAt).toBeDefined();

        // Verify document date was updated
        const updatedDocumentDate = await documentDateModel.findByPk(
          documentDate.id,
          { transaction },
        );
        expect(updatedDocumentDate?.resolved).toBe(true);
        expect(updatedDocumentDate?.resolvedAt).toBeDefined();

        await transaction.commit();
      } catch {
        await transaction.rollback();
      }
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
          date: '2024-12-31' as any,
          resolved: false,
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization2.id, // Different organization
        documentId: document.id,
        dateId: documentDate.id,
        resolved: true,
        resolvedByUserId: user.id,
      };

      await expect(
        resolveDocumentDateUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.documents.notFound',
      });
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
        resolved: true,
        resolvedByUserId: user.id,
      };

      await expect(
        resolveDocumentDateUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.dates.notFound',
      });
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
          resolved: false,
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        documentId: document2.id, // Different document
        dateId: documentDate.id,
        resolved: true,
        resolvedByUserId: user.id,
      };

      await expect(
        resolveDocumentDateUseCase.execute(params),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.dates.notFound',
      });
    });
  });

  describe('Edge Cases', () => {
    it('should resolve already resolved date', async () => {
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
          resolved: true,
          resolvedAt: new Date('2024-01-01'),
          resolvedByUserId: user.id,
          resolutionNotes: 'Original resolution',
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
        resolved: true,
        resolutionNotes: 'Updated resolution',
        resolvedByUserId: user.id,
      };

      const result = await resolveDocumentDateUseCase.execute(params);

      expect(result.resolved).toBe(true);
      expect(result.resolutionNotes).toBe('Updated resolution');

      // Verify document date was updated
      const updatedDocumentDate = await documentDateModel.findByPk(
        documentDate.id,
      );
      expect(updatedDocumentDate?.resolved).toBe(true);
      expect(updatedDocumentDate?.resolutionNotes).toBe('Updated resolution');
    });

    it('should unresolve already unresolved date', async () => {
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
          resolved: false,
          createdByUserId: user.id,
        },
      });

      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
        resolved: false,
        resolvedByUserId: user.id,
      };

      const result = await resolveDocumentDateUseCase.execute(params);

      expect(result.resolved).toBe(false);
      expect(result.resolvedAt).toBeUndefined();
      expect(result.resolvedBy).toBeUndefined();
      expect(result.resolutionNotes).toBeUndefined();

      // Verify document date remains unchanged
      const unchangedDocumentDate = await documentDateModel.findByPk(
        documentDate.id,
      );
      expect(unchangedDocumentDate?.resolved).toBe(false);
      expect(unchangedDocumentDate?.resolvedAt).toBeNull();
      expect(unchangedDocumentDate?.resolvedByUserId).toBeNull();
      expect(unchangedDocumentDate?.resolutionNotes).toBeNull();
    });

    it('should resolve with special characters in notes', async () => {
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
          resolved: false,
          createdByUserId: user.id,
        },
      });

      const specialNotes =
        'Resolução & Especial: @#$%^&*() - Unicode: ção, ñ, émojis 🚀';
      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
        resolved: true,
        resolutionNotes: specialNotes,
        resolvedByUserId: user.id,
      };

      const result = await resolveDocumentDateUseCase.execute(params);

      expect(result.resolved).toBe(true);
      expect(result.resolutionNotes).toBe(specialNotes);

      // Verify document date was updated
      const updatedDocumentDate = await documentDateModel.findByPk(
        documentDate.id,
      );
      expect(updatedDocumentDate?.resolved).toBe(true);
      expect(updatedDocumentDate?.resolutionNotes).toBe(specialNotes);
    });

    it('should toggle resolve/unresolve multiple times', async () => {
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
          resolved: false,
          createdByUserId: user.id,
        },
      });

      // First resolve
      const resolveParams = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
        resolved: true,
        resolutionNotes: 'First resolution',
        resolvedByUserId: user.id,
      };

      const resolveResult =
        await resolveDocumentDateUseCase.execute(resolveParams);
      expect(resolveResult.resolved).toBe(true);
      expect(resolveResult.resolutionNotes).toBe('First resolution');

      // Then unresolve
      const unresolveParams = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
        resolved: false,
        resolvedByUserId: user.id,
      };

      const unresolveResult =
        await resolveDocumentDateUseCase.execute(unresolveParams);
      expect(unresolveResult.resolved).toBe(false);
      expect(unresolveResult.resolvedAt).toBeUndefined();
      expect(unresolveResult.resolvedBy).toBeUndefined();
      expect(unresolveResult.resolutionNotes).toBeUndefined();

      // Then resolve again
      const resolveAgainParams = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
        resolved: true,
        resolutionNotes: 'Second resolution',
        resolvedByUserId: user.id,
      };

      const resolveAgainResult =
        await resolveDocumentDateUseCase.execute(resolveAgainParams);
      expect(resolveAgainResult.resolved).toBe(true);
      expect(resolveAgainResult.resolutionNotes).toBe('Second resolution');
    });

    it('should handle different resolvedBy users', async () => {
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

      const documentDate = await createDocumentDate({
        data: {
          documentId: document.id,
          label: 'Important Date',
          date: '2024-12-31' as any,
          resolved: false,
          createdByUserId: user1.id,
        },
      });

      // Resolve with user1
      const params1 = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
        resolved: true,
        resolutionNotes: 'Resolved by user1',
        resolvedByUserId: user1.id,
      };

      const result1 = await resolveDocumentDateUseCase.execute(params1);
      expect(result1.resolvedBy?.id).toBe(user1.id);
      expect(result1.resolvedBy?.firstName).toBe('John');
      expect(result1.resolvedBy?.lastName).toBe('Doe');

      // Unresolve
      const unresolveParams = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
        resolved: false,
        resolvedByUserId: user1.id,
      };

      await resolveDocumentDateUseCase.execute(unresolveParams);

      // Resolve with user2
      const params2 = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
        resolved: true,
        resolutionNotes: 'Resolved by user2',
        resolvedByUserId: user2.id,
      };

      const result2 = await resolveDocumentDateUseCase.execute(params2);
      expect(result2.resolvedBy?.id).toBe(user2.id);
      expect(result2.resolvedBy?.firstName).toBe('Jane');
      expect(result2.resolvedBy?.lastName).toBe('Smith');
    });

    it('should handle long resolution notes', async () => {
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
          resolved: false,
          createdByUserId: user.id,
        },
      });

      const longNotes = 'A'.repeat(1000); // Very long resolution notes
      const params = {
        organizationId: organization.id,
        documentId: document.id,
        dateId: documentDate.id,
        resolved: true,
        resolutionNotes: longNotes,
        resolvedByUserId: user.id,
      };

      const result = await resolveDocumentDateUseCase.execute(params);

      expect(result.resolved).toBe(true);
      expect(result.resolutionNotes).toBe(longNotes);

      // Verify document date was updated
      const updatedDocumentDate = await documentDateModel.findByPk(
        documentDate.id,
      );
      expect(updatedDocumentDate?.resolved).toBe(true);
      expect(updatedDocumentDate?.resolutionNotes).toBe(longNotes);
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
          date: '2024-12-31' as any,
          resolved: false,
          createdByUserId: user.id,
        },
      });

      const transaction = await sequelize.transaction();

      try {
        const params = {
          organizationId: organization.id,
          documentId: document.id,
          dateId: randomUUID(), // Non-existent document date
          resolved: true,
          resolvedByUserId: user.id,
        };

        await resolveDocumentDateUseCase.execute(params, transaction);
      } catch {
        await transaction.rollback();
      }

      // Verify document date was not updated
      const unchangedDocumentDate = await documentDateModel.findByPk(
        documentDate.id,
      );
      expect(unchangedDocumentDate?.resolved).toBe(false);
      expect(unchangedDocumentDate?.resolvedAt).toBeNull();
      expect(unchangedDocumentDate?.resolvedByUserId).toBeNull();
      expect(unchangedDocumentDate?.resolutionNotes).toBeNull();
    });
  });
});
