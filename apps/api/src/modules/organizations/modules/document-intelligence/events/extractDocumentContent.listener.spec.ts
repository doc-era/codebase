import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { CheckProductActiveUseCase } from '../../products/useCases/check-product-active.useCase';
import { ExtractDocumentContentListener } from './extractDocumentContent.listener';
import { Sequelize } from 'sequelize-typescript';
import { Nack } from '@golevelup/nestjs-rabbitmq';
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createDocument } from '../../../../../../tests/factories/document.factory';
import { createDocumentVersion } from '../../../../../../tests/factories/documentVersion.factory';
import { createStorageFile } from '../../../../../../tests/factories/storageFile.factory';
import { createSubscription } from '../../../../../../tests/factories/subscription.factory';
import { createSubscriptionProduct } from '../../../../../../tests/factories/subscriptionProduct.factory';
import { seedDefaultProducts } from '../../../../../../tests/factories/product.factory';
import DocumentContent from '../../../../../database/models/document-content.model';
import { OcrStatus } from '../../../../../shared/enums/ocr-status.enum';
import Product from '../../../../../database/models/product.model';
import { SubscriptionStatus } from '../../../../../database/enums/SubscriptionStatus';
import { ProcessDocumentOcrUseCase } from '../useCases/process-document-ocr.useCase';

describe('ExtractDocumentContentListener', () => {
  let module: TestingModule;
  let listener: ExtractDocumentContentListener;
  let sequelize: Sequelize;
  let documentContentModel: typeof DocumentContent;
  let processDocumentOcrUseCase: ProcessDocumentOcrUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        CheckProductActiveUseCase,
        ExtractDocumentContentListener,
        {
          provide: ProcessDocumentOcrUseCase,
          useValue: { execute: jest.fn() },
        },
      ],
    }).compile();

    listener = module.get<ExtractDocumentContentListener>(
      ExtractDocumentContentListener,
    );
    processDocumentOcrUseCase = module.get<ProcessDocumentOcrUseCase>(
      ProcessDocumentOcrUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    documentContentModel = sequelize.models
      .DocumentContent as typeof DocumentContent;

    processDocumentOcrUseCase.execute = jest.fn().mockResolvedValue(undefined);
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should create document content with pending status when organization has intelligence product', async () => {
      // Seed products
      await seedDefaultProducts();

      // Setup organization with intelligence product
      const org = await createOrganization();
      const user = await createUser();

      const intelligenceProduct = await Product.findOne({
        where: { slug: 'document-intelligence' },
      });

      const subscription = await createSubscription({
        data: {
          organizationId: org.id,
          status: SubscriptionStatus.ACTIVE,
        },
      });

      await createSubscriptionProduct({
        subscriptionId: subscription.id,
        productId: intelligenceProduct!.id,
      });

      const document = await createDocument({
        data: {
          organizationId: org.id,
          createdByUserId: user.id,
        },
      });

      const storageFile = await createStorageFile({
        data: {
          organizationId: org.id,
        },
      });

      const version = await createDocumentVersion({
        data: {
          documentId: document.id,
          storageFileId: storageFile.id,
          uploadedByUserId: user.id,
        },
      });

      // Execute listener
      // Note: ProcessDocumentOcrUseCase will fail trying to download from S3,
      // but DocumentContent should still be created with PENDING status
      try {
        const result = await listener.execute({
          documentVersionId: version.id,
          storageFileId: storageFile.id,
          organizationId: org.id,
          mimeType: 'application/pdf',
        });

        // Should not return Nack
        expect(result).toBeUndefined();
      } catch (error) {
        // Expected S3 error - file doesn't exist in test environment
        expect(error).toBeDefined();
      }

      // Wait a bit for async operations to complete
      await new Promise((resolve) => setTimeout(resolve, 100));

      // Should create document content with PENDING status
      const content = await documentContentModel.findOne({
        where: { documentVersionId: version.id },
      });

      expect(content).toBeDefined();
      // Use the raw database field name to check status
      expect(content?.getDataValue('ocrStatus')).toBe(OcrStatus.PENDING);
      expect(content?.documentVersionId).toBe(version.id);
    });

    it('should work with organization in TRIAL status', async () => {
      await seedDefaultProducts();

      const org = await createOrganization();
      const user = await createUser();

      const intelligenceProduct = await Product.findOne({
        where: { slug: 'document-intelligence' },
      });

      const subscription = await createSubscription({
        data: {
          organizationId: org.id,
          status: SubscriptionStatus.TRIAL,
        },
      });

      await createSubscriptionProduct({
        subscriptionId: subscription.id,
        productId: intelligenceProduct!.id,
      });

      const document = await createDocument({
        data: {
          organizationId: org.id,
          createdByUserId: user.id,
        },
      });

      const storageFile = await createStorageFile({
        data: {
          organizationId: org.id,
        },
      });

      const version = await createDocumentVersion({
        data: {
          documentId: document.id,
          storageFileId: storageFile.id,
          uploadedByUserId: user.id,
        },
      });

      // Note: ProcessDocumentOcrUseCase will fail trying to download from S3,
      // but DocumentContent should still be created with PENDING status
      const result = await listener.execute({
        documentVersionId: version.id,
        storageFileId: storageFile.id,
        organizationId: org.id,
        mimeType: 'application/pdf',
      });

      expect(result).toBeUndefined();

      const content = await documentContentModel.findOne({
        where: { documentVersionId: version.id },
      });

      expect(content).toBeDefined();
      // Use the raw database field name to check status
      expect(content?.getDataValue('ocrStatus')).toBe(OcrStatus.PENDING);
    });

    it('acks a redelivered message (at-least-once) without extracting the same version twice', async () => {
      await seedDefaultProducts();
      const org = await createOrganization();
      const user = await createUser();
      const intelligenceProduct = await Product.findOne({
        where: { slug: 'document-intelligence' },
      });
      const subscription = await createSubscription({
        data: { organizationId: org.id, status: SubscriptionStatus.ACTIVE },
      });
      await createSubscriptionProduct({
        subscriptionId: subscription.id,
        productId: intelligenceProduct!.id,
      });
      const document = await createDocument({
        data: { organizationId: org.id, createdByUserId: user.id },
      });
      const storageFile = await createStorageFile({
        data: { organizationId: org.id },
      });
      const version = await createDocumentVersion({
        data: {
          documentId: document.id,
          storageFileId: storageFile.id,
          uploadedByUserId: user.id,
        },
      });
      const message = {
        documentVersionId: version.id,
        storageFileId: storageFile.id,
        organizationId: org.id,
        mimeType: 'application/pdf',
      };
      const ocr = processDocumentOcrUseCase.execute as jest.Mock;
      ocr.mockClear();

      await listener.execute(message);
      // Before: unique violation on document_contents.document_version_id,
      // retried 3 times and dead-lettered.
      await expect(listener.execute(message)).resolves.toBeUndefined();

      expect(ocr).toHaveBeenCalledTimes(1);
      expect(
        await documentContentModel.count({
          where: { documentVersionId: version.id },
        }),
      ).toBe(1);
    });
  });

  describe('Failure Cases', () => {
    it('should return Nack(false) when document version does not exist', async () => {
      const nonExistentId = '123e4567-e89b-12d3-a456-426614174000';
      const result = await listener.execute({
        documentVersionId: nonExistentId,
        storageFileId: '123e4567-e89b-12d3-a456-426614174001',
        organizationId: '123e4567-e89b-12d3-a456-426614174002',
        mimeType: 'application/pdf',
      });

      expect(result).toBeInstanceOf(Nack);
      expect((result as Nack).requeue).toBe(false);
    });

    it('should return Nack() when organization does not have intelligence product', async () => {
      const org = await createOrganization();
      const user = await createUser();

      // Create subscription without intelligence product
      await createSubscription({
        data: {
          organizationId: org.id,
          status: SubscriptionStatus.ACTIVE,
        },
      });

      const document = await createDocument({
        data: {
          organizationId: org.id,
          createdByUserId: user.id,
        },
      });

      const storageFile = await createStorageFile({
        data: {
          organizationId: org.id,
        },
      });

      const version = await createDocumentVersion({
        data: {
          documentId: document.id,
          storageFileId: storageFile.id,
          uploadedByUserId: user.id,
        },
      });

      const result = await listener.execute({
        documentVersionId: version.id,
        storageFileId: storageFile.id,
        organizationId: org.id,
        mimeType: 'application/pdf',
      });

      expect(result).toBeInstanceOf(Nack);

      // Should not create document content
      const content = await documentContentModel.findOne({
        where: { documentVersionId: version.id },
      });

      expect(content).toBeNull();
    });

    it('should return Nack() when organization has no subscription', async () => {
      const org = await createOrganization();
      const user = await createUser();

      // No subscription created

      const document = await createDocument({
        data: {
          organizationId: org.id,
          createdByUserId: user.id,
        },
      });

      const storageFile = await createStorageFile({
        data: {
          organizationId: org.id,
        },
      });

      const version = await createDocumentVersion({
        data: {
          documentId: document.id,
          storageFileId: storageFile.id,
          uploadedByUserId: user.id,
        },
      });

      const result = await listener.execute({
        documentVersionId: version.id,
        storageFileId: storageFile.id,
        organizationId: org.id,
        mimeType: 'application/pdf',
      });

      expect(result).toBeInstanceOf(Nack);

      const content = await documentContentModel.findOne({
        where: { documentVersionId: version.id },
      });

      expect(content).toBeNull();
    });

    it('should return Nack() when subscription is not ACTIVE or TRIAL', async () => {
      await seedDefaultProducts();

      const org = await createOrganization();
      const user = await createUser();

      const intelligenceProduct = await Product.findOne({
        where: { slug: 'document-intelligence' },
      });

      const subscription = await createSubscription({
        data: {
          organizationId: org.id,
          status: SubscriptionStatus.CANCELED,
        },
      });

      await createSubscriptionProduct({
        subscriptionId: subscription.id,
        productId: intelligenceProduct!.id,
      });

      const document = await createDocument({
        data: {
          organizationId: org.id,
          createdByUserId: user.id,
        },
      });

      const storageFile = await createStorageFile({
        data: {
          organizationId: org.id,
        },
      });

      const version = await createDocumentVersion({
        data: {
          documentId: document.id,
          storageFileId: storageFile.id,
          uploadedByUserId: user.id,
        },
      });

      const result = await listener.execute({
        documentVersionId: version.id,
        storageFileId: storageFile.id,
        organizationId: org.id,
        mimeType: 'application/pdf',
      });

      expect(result).toBeInstanceOf(Nack);

      const content = await documentContentModel.findOne({
        where: { documentVersionId: version.id },
      });

      expect(content).toBeNull();
    });
  });
});
