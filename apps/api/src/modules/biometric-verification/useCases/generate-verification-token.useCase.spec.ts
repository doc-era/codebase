import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { QRCodeGeneratorService } from '../services/qr-code-generator.service';
import { Sequelize } from 'sequelize-typescript';
import { GenerateVerificationTokenUseCase } from './generate-verification-token.useCase';
import BiometricVerification, {
  BiometricVerificationStatus,
} from '../../../database/models/biometric-verification.model';

describe('GenerateVerificationTokenUseCase', () => {
  let module: TestingModule;
  let useCase: GenerateVerificationTokenUseCase;
  let sequelize: Sequelize;
  let biometricVerificationModel: typeof BiometricVerification;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [GenerateVerificationTokenUseCase, QRCodeGeneratorService],
    }).compile();

    useCase = module.get<GenerateVerificationTokenUseCase>(
      GenerateVerificationTokenUseCase,
    );
    sequelize = module.get<Sequelize>(Sequelize);
    biometricVerificationModel = sequelize.models
      .BiometricVerification as typeof BiometricVerification;
  });

  afterAll(async () => {
    await module.close();
  });

  describe('Success Cases', () => {
    it('should generate a verification token with QR code', async () => {
      // Act
      const result = await useCase.execute({});

      // Assert
      expect(result.id).toBeDefined();
      expect(result.token).toBeDefined();
      expect(result.token).toHaveLength(64); // 32 bytes = 64 hex chars
      expect(result.qrCodeDataUrl).toMatch(/^data:image\/png;base64,/);
      expect(result.verificationUrl).toContain(result.token);
      expect(result.status).toBe(BiometricVerificationStatus.PENDING);
      expect(result.expiresAt).toBeDefined();
      expect(result.createdAt).toBeDefined();

      // Verify database record
      const verification = await biometricVerificationModel.findByPk(
        result.id,
      );
      expect(verification).toBeDefined();
      expect(verification?.token).toBe(result.token);
      expect(verification?.verificationStatus).toBe(
        BiometricVerificationStatus.PENDING,
      );
      expect(verification?.documentPhotoFileId).toBeNull();
      expect(verification?.selfiePhotoFileId).toBeNull();
      expect(verification?.usedAt).toBeNull();
    });

    it('should generate unique tokens for multiple requests', async () => {
      // Arrange & Act
      const result1 = await useCase.execute({});
      const result2 = await useCase.execute({});

      // Assert
      expect(result1.token).not.toBe(result2.token);
      expect(result1.id).not.toBe(result2.id);
    });

    it('should set expiration to 24 hours from now', async () => {
      // Arrange
      const beforeExecution = new Date();
      beforeExecution.setHours(beforeExecution.getHours() + 24);

      // Act
      const result = await useCase.execute({});

      // Assert
      const afterExecution = new Date();
      afterExecution.setHours(afterExecution.getHours() + 24);

      const expiresAt = new Date(result.expiresAt);
      expect(expiresAt.getTime()).toBeGreaterThanOrEqual(
        beforeExecution.getTime() - 1000,
      ); // 1 second tolerance
      expect(expiresAt.getTime()).toBeLessThanOrEqual(
        afterExecution.getTime() + 1000,
      ); // 1 second tolerance
    });

    it('should accept optional organizationId and context', async () => {
      // Arrange
      const organizationId = 'test-org-id';
      const context = 'member_verification';

      // Act
      const result = await useCase.execute({ organizationId, context });

      // Assert
      expect(result.id).toBeDefined();
      expect(result.token).toBeDefined();
      // Note: organizationId and context are not stored in the model currently
      // They're available for future use if needed
    });
  });

  describe('Transaction Handling', () => {
    it('should work with transaction', async () => {
      // Arrange
      const transaction = await sequelize.transaction();

      try {
        // Act
        const result = await useCase.execute({}, transaction);

        // Assert
        expect(result.id).toBeDefined();

        // Verify within transaction
        const verification = await biometricVerificationModel.findByPk(
          result.id,
          { transaction },
        );
        expect(verification).toBeDefined();

        await transaction.commit();

        // Verify after commit
        const verificationAfterCommit =
          await biometricVerificationModel.findByPk(result.id);
        expect(verificationAfterCommit).toBeDefined();
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
    });
  });

  describe('QR Code Generation', () => {
    it('should generate valid QR code data URL', async () => {
      // Act
      const result = await useCase.execute({});

      // Assert
      expect(result.qrCodeDataUrl).toMatch(/^data:image\/png;base64,/);
      expect(result.qrCodeDataUrl.length).toBeGreaterThan(100); // QR code should be substantial
    });

    it('should generate verification URL with token', async () => {
      // Act
      const result = await useCase.execute({});

      // Assert
      expect(result.verificationUrl).toContain('/biometric-verification/');
      expect(result.verificationUrl).toContain(result.token);
    });
  });
});

