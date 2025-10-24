import { Test, TestingModule } from '@nestjs/testing';
import { Sequelize } from 'sequelize-typescript';
import { AppModule } from '../../../../../app.module';
import { NotifyDocumentUploadedUseCase } from './notify-document-uploaded.useCase';
import Notification from '../../../../../database/models/notification.model';
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { generateUniqueEmail } from '../../../../../../tests/helpers/email';
import { generateUniqueOrgName } from '../../../../../../tests/helpers/organization';
import { NotificationType } from '../../../../../database/enums/notification-type.enum';
import { NotificationSeverity } from '../../../../../database/enums/notification-severity.enum';
import { randomUUID } from 'node:crypto';

describe('NotifyDocumentUploadedUseCase', () => {
  let module: TestingModule;
  let notifyDocumentUploadedUseCase: NotifyDocumentUploadedUseCase;
  let sequelize: Sequelize;
  let notificationModel: typeof Notification;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    notifyDocumentUploadedUseCase = module.get<NotifyDocumentUploadedUseCase>(
      NotifyDocumentUploadedUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    notificationModel = sequelize.models.Notification as typeof Notification;
  });

  afterEach(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should create notification for document upload', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const uploaderUser = await createUser({
        data: { email: generateUniqueEmail('uploader') },
      });

      const targetUser = await createUser({
        data: { email: generateUniqueEmail('target') },
      });

      const uploaderMember = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: uploaderUser.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const targetMember = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: targetUser.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const documentId = randomUUID();
      const documentName = 'Test Document.pdf';

      const params = {
        organizationId: organization.id,
        documentId,
        documentName,
        targetMemberId: targetMember.id,
        uploadedByMemberId: uploaderMember.id,
      };

      const result = await notifyDocumentUploadedUseCase.execute(params);

      expect(result.id).toBeDefined();
      expect(result.targetMemberId).toBe(targetMember.id);

      // Verify notification was created
      const notification = await notificationModel.findByPk(result.id);
      expect(notification).toBeDefined();
      expect(notification?.organizationId).toBe(organization.id);
      expect(notification?.targetMemberId).toBe(targetMember.id);
      expect(notification?.sentByMemberId).toBe(uploaderMember.id);
      expect(notification?.type).toBe(NotificationType.DOCUMENT_UPLOADED);
      expect(notification?.severity).toBe(NotificationSeverity.INFO);
      expect(notification?.title).toBe('Novo documento disponível');
      expect(notification?.description).toBe(
        `O documento "${documentName}" foi adicionado e está disponível para você.`,
      );
      expect(notification?.metadata).toEqual({
        documentId,
        documentName,
        uploadedByMemberId: uploaderMember.id,
      });
      expect(notification?.isSystem).toBe(false);
      expect(notification?.shouldSendEmail).toBe(false);
      expect(notification?.priority).toBe(0);
    });

    it('should handle document with special characters in name', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const uploaderUser = await createUser({
        data: { email: generateUniqueEmail('uploader') },
      });

      const targetUser = await createUser({
        data: { email: generateUniqueEmail('target') },
      });

      const uploaderMember = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: uploaderUser.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const targetMember = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: targetUser.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const documentId = randomUUID();
      const specialName =
        'Documento & Especial: @#$%^&*() - Unicode: ção, ñ, émojis 🚀.pdf';

      const params = {
        organizationId: organization.id,
        documentId,
        documentName: specialName,
        targetMemberId: targetMember.id,
        uploadedByMemberId: uploaderMember.id,
      };

      const result = await notifyDocumentUploadedUseCase.execute(params);

      const notification = await notificationModel.findByPk(result.id);
      expect(notification?.description).toContain(specialName);
      expect(notification?.metadata.documentName).toBe(specialName);
    });

    it('should work with transaction', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const uploaderUser = await createUser({
        data: { email: generateUniqueEmail('uploader') },
      });

      const targetUser = await createUser({
        data: { email: generateUniqueEmail('target') },
      });

      const uploaderMember = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: uploaderUser.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const targetMember = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: targetUser.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const documentId = randomUUID();
      const documentName = 'Test Document.pdf';

      const transaction = await sequelize.transaction();

      try {
        const params = {
          organizationId: organization.id,
          documentId,
          documentName,
          targetMemberId: targetMember.id,
          uploadedByMemberId: uploaderMember.id,
        };

        const result = await notifyDocumentUploadedUseCase.execute(
          params,
          transaction,
        );

        expect(result.id).toBeDefined();

        // Verify notification was created
        const notification = await notificationModel.findByPk(result.id, {
          transaction,
        });
        expect(notification).toBeDefined();

        await transaction.commit();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
    });

    it('should handle same uploader and target member', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const user = await createUser({
        data: { email: generateUniqueEmail('user') },
      });

      const member = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: user.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const documentId = randomUUID();
      const documentName = 'Test Document.pdf';

      const params = {
        organizationId: organization.id,
        documentId,
        documentName,
        targetMemberId: member.id,
        uploadedByMemberId: member.id, // Same member
      };

      const result = await notifyDocumentUploadedUseCase.execute(params);

      expect(result.id).toBeDefined();
      expect(result.targetMemberId).toBe(member.id);

      const notification = await notificationModel.findByPk(result.id);
      expect(notification?.targetMemberId).toBe(member.id);
      expect(notification?.sentByMemberId).toBe(member.id);
    });

    it('should handle concurrent notification creation', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const uploaderUser = await createUser({
        data: { email: generateUniqueEmail('uploader') },
      });

      const targetUser = await createUser({
        data: { email: generateUniqueEmail('target') },
      });

      const uploaderMember = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: uploaderUser.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const targetMember = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: targetUser.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const documentName = 'Test Document.pdf';

      // Create multiple notifications concurrently
      const results = await Promise.all(
        Array.from({ length: 5 }, (_, i) => {
          const params = {
            organizationId: organization.id,
            documentId: randomUUID(),
            documentName: `${documentName} ${i}`,
            targetMemberId: targetMember.id,
            uploadedByMemberId: uploaderMember.id,
          };

          return notifyDocumentUploadedUseCase.execute(params);
        }),
      );

      expect(results).toHaveLength(5);
      expect(results.every((r) => r.id)).toBe(true);
      expect(results.every((r) => r.targetMemberId === targetMember.id)).toBe(
        true,
      );

      // Verify all notifications were created
      const notifications = await Promise.all(
        results.map((r) => notificationModel.findByPk(r.id)),
      );
      expect(notifications.every((n) => n !== null)).toBe(true);
    });
  });

  describe('Failure Cases', () => {
    it('should handle target member not found', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const uploaderUser = await createUser({
        data: { email: generateUniqueEmail('uploader') },
      });

      const uploaderMember = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: uploaderUser.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const documentId = randomUUID();
      const documentName = 'Test Document.pdf';

      const params = {
        organizationId: organization.id,
        documentId,
        documentName,
        targetMemberId: randomUUID(), // Non-existent member
        uploadedByMemberId: uploaderMember.id,
      };

      await expect(
        notifyDocumentUploadedUseCase.execute(params),
      ).rejects.toThrow();
    });

    it('should handle uploader member not found', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const targetUser = await createUser({
        data: { email: generateUniqueEmail('target') },
      });

      const targetMember = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: targetUser.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const documentId = randomUUID();
      const documentName = 'Test Document.pdf';

      const params = {
        organizationId: organization.id,
        documentId,
        documentName,
        targetMemberId: targetMember.id,
        uploadedByMemberId: randomUUID(), // Non-existent member
      };

      await expect(
        notifyDocumentUploadedUseCase.execute(params),
      ).rejects.toThrow();
    });

    it('should handle transaction rollback on error', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const transaction = await sequelize.transaction();

      try {
        const params = {
          organizationId: organization.id,
          documentId: randomUUID(),
          documentName: 'Test Document.pdf',
          targetMemberId: randomUUID(), // Non-existent member
          uploadedByMemberId: randomUUID(), // Non-existent member
        };

        await notifyDocumentUploadedUseCase.execute(params, transaction);
      } catch {
        await transaction.rollback();
      }

      // Verify no notifications were created
      const notificationCount = await notificationModel.count({
        where: { organizationId: organization.id },
      });
      expect(notificationCount).toBe(0);
    });
  });

  describe('Edge Cases', () => {
    it('should handle document with very long name', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const uploaderUser = await createUser({
        data: { email: generateUniqueEmail('uploader') },
      });

      const targetUser = await createUser({
        data: { email: generateUniqueEmail('target') },
      });

      const uploaderMember = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: uploaderUser.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const targetMember = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: targetUser.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const documentId = randomUUID();
      const longName = 'A'.repeat(300) + '.pdf';

      const params = {
        organizationId: organization.id,
        documentId,
        documentName: longName,
        targetMemberId: targetMember.id,
        uploadedByMemberId: uploaderMember.id,
      };

      const result = await notifyDocumentUploadedUseCase.execute(params);

      const notification = await notificationModel.findByPk(result.id);
      expect(notification?.description).toContain(longName);
      expect(notification?.metadata.documentName).toBe(longName);
    });

    it('should handle document with empty name', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const uploaderUser = await createUser({
        data: { email: generateUniqueEmail('uploader') },
      });

      const targetUser = await createUser({
        data: { email: generateUniqueEmail('target') },
      });

      const uploaderMember = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: uploaderUser.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const targetMember = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: targetUser.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const documentId = randomUUID();
      const emptyName = '';

      const params = {
        organizationId: organization.id,
        documentId,
        documentName: emptyName,
        targetMemberId: targetMember.id,
        uploadedByMemberId: uploaderMember.id,
      };

      const result = await notifyDocumentUploadedUseCase.execute(params);

      const notification = await notificationModel.findByPk(result.id);
      expect(notification?.description).toContain('""');
      expect(notification?.metadata.documentName).toBe(emptyName);
    });

    it('should handle document with whitespace name', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const uploaderUser = await createUser({
        data: { email: generateUniqueEmail('uploader') },
      });

      const targetUser = await createUser({
        data: { email: generateUniqueEmail('target') },
      });

      const uploaderMember = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: uploaderUser.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const targetMember = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: targetUser.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const documentId = randomUUID();
      const whitespaceName = '   Test Document   ';

      const params = {
        organizationId: organization.id,
        documentId,
        documentName: whitespaceName,
        targetMemberId: targetMember.id,
        uploadedByMemberId: uploaderMember.id,
      };

      const result = await notifyDocumentUploadedUseCase.execute(params);

      const notification = await notificationModel.findByPk(result.id);
      expect(notification?.description).toContain(whitespaceName);
      expect(notification?.metadata.documentName).toBe(whitespaceName);
    });

    it('should handle document with unicode characters', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const uploaderUser = await createUser({
        data: { email: generateUniqueEmail('uploader') },
      });

      const targetUser = await createUser({
        data: { email: generateUniqueEmail('target') },
      });

      const uploaderMember = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: uploaderUser.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const targetMember = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: targetUser.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const documentId = randomUUID();
      const unicodeName =
        'Documento com Caracteres Especiais: ção, ñ, émojis 🚀.pdf';

      const params = {
        organizationId: organization.id,
        documentId,
        documentName: unicodeName,
        targetMemberId: targetMember.id,
        uploadedByMemberId: uploaderMember.id,
      };

      const result = await notifyDocumentUploadedUseCase.execute(params);

      const notification = await notificationModel.findByPk(result.id);
      expect(notification?.description).toContain(unicodeName);
      expect(notification?.metadata.documentName).toBe(unicodeName);
    });

    it('should handle document with special file extensions', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const uploaderUser = await createUser({
        data: { email: generateUniqueEmail('uploader') },
      });

      const targetUser = await createUser({
        data: { email: generateUniqueEmail('target') },
      });

      const uploaderMember = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: uploaderUser.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const targetMember = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: targetUser.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const testCases = [
        'document.pdf',
        'document.docx',
        'document.xlsx',
        'document.pptx',
        'document.txt',
        'document.csv',
        'document.json',
        'document.xml',
        'document.html',
        'document.zip',
        'document.rar',
        'document.7z',
        'document.tar.gz',
        'document.exe',
        'document.dll',
        'document.so',
        'document.dylib',
      ];

      for (const extension of testCases) {
        const documentId = randomUUID();
        const documentName = `Test Document.${extension}`;

        const params = {
          organizationId: organization.id,
          documentId,
          documentName,
          targetMemberId: targetMember.id,
          uploadedByMemberId: uploaderMember.id,
        };

        const result = await notifyDocumentUploadedUseCase.execute(params);

        const notification = await notificationModel.findByPk(result.id);
        expect(notification?.description).toContain(documentName);
        expect(notification?.metadata.documentName).toBe(documentName);
      }
    });

    it('should handle multiple documents with same name', async () => {
      const organization = await createOrganization({
        data: { name: generateUniqueOrgName() },
      });

      const uploaderUser = await createUser({
        data: { email: generateUniqueEmail('uploader') },
      });

      const targetUser = await createUser({
        data: { email: generateUniqueEmail('target') },
      });

      const uploaderMember = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: uploaderUser.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const targetMember = await createOrganizationMember({
        data: {
          organizationId: organization.id,
          userId: targetUser.id,
          isActive: true,
          joinedAt: new Date(),
        },
      });

      const documentName = 'Test Document.pdf';

      // Create multiple notifications with same document name
      const results = await Promise.all(
        Array.from({ length: 3 }, () => {
          const params = {
            organizationId: organization.id,
            documentId: randomUUID(),
            documentName,
            targetMemberId: targetMember.id,
            uploadedByMemberId: uploaderMember.id,
          };

          return notifyDocumentUploadedUseCase.execute(params);
        }),
      );

      expect(results).toHaveLength(3);
      expect(results.every((r) => r.id)).toBe(true);

      // Verify all notifications were created with same document name
      const notifications = await Promise.all(
        results.map((r) => notificationModel.findByPk(r.id)),
      );
      expect(
        notifications.every((n) => n?.metadata.documentName === documentName),
      ).toBe(true);
    });
  });
});
