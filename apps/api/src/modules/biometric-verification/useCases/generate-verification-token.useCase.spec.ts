import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { QRCodeGeneratorService } from '../services/qr-code-generator.service';
import { Sequelize } from 'sequelize-typescript';
import { GenerateVerificationTokenUseCase } from './generate-verification-token.useCase';
import BiometricVerification, {
  BiometricVerificationStatus,
} from '../../../database/models/biometric-verification.model';
import { SignerStatus } from '../../../database/models/signature-request-signer.model';
import { createOrgWithMembers } from '../../../../tests/helpers/organization';
import {
  createExternalSigner,
  createSignatureRequestScenario,
} from '../../../../tests/helpers/signature-request';
import { createOrganization } from '../../../../tests/factories/organization.factory';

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

  const newSigner = async (data?: Parameters<typeof createExternalSigner>[1]) =>
    createExternalSigner(await createSignatureRequestScenario(), data);

  describe('Success Cases', () => {
    it('should generate a verification bound to the external signer', async () => {
      const signer = await newSigner();

      const result = await useCase.execute({
        signerToken: signer.accessToken!,
      });

      expect(result.id).toBeDefined();
      expect(result.token).toHaveLength(64); // 32 bytes = 64 hex chars
      expect(result.qrCodeDataUrl).toMatch(/^data:image\/png;base64,/);
      expect(result.verificationUrl).toContain(result.token);
      expect(result.status).toBe(BiometricVerificationStatus.PENDING);

      const verification = await biometricVerificationModel.findByPk(result.id);
      expect(verification?.signatureRequestSignerId).toBe(signer.id);
      expect(verification?.organizationMemberId).toBeNull();
      expect(verification?.consumedAt).toBeNull();
      expect(verification?.usedAt).toBeNull();
      expect(verification?.documentPhotoFileId).toBeNull();
      expect(verification?.selfiePhotoFileId).toBeNull();
    });

    it('should generate a verification bound to an already-authorized signer (by id)', async () => {
      const signer = await newSigner();

      const result = await useCase.execute({ signerId: signer.id });

      const verification = await biometricVerificationModel.findByPk(result.id);
      expect(verification?.signatureRequestSignerId).toBe(signer.id);
      expect(verification?.organizationMemberId).toBeNull();
      expect(result.verificationUrl).toBe(
        `${process.env.FRONTEND_URL}/biometric-verification/${result.token}`,
      );
    });

    it("should generate a verification bound to the caller's membership", async () => {
      const { organization, members } = await createOrgWithMembers({
        memberCount: 1,
      });
      const [{ user, member }] = members;

      const result = await useCase.execute({
        organizationId: organization.id,
        userId: user.id,
      });

      const verification = await biometricVerificationModel.findByPk(result.id);
      expect(verification?.organizationMemberId).toBe(member.id);
      expect(verification?.signatureRequestSignerId).toBeNull();
    });

    it('should generate unique tokens for multiple requests', async () => {
      const signer = await newSigner();

      const result1 = await useCase.execute({
        signerToken: signer.accessToken!,
      });
      const result2 = await useCase.execute({
        signerToken: signer.accessToken!,
      });

      expect(result1.token).not.toBe(result2.token);
      expect(result1.id).not.toBe(result2.id);
    });

    it('should set expiration to 24 hours from now', async () => {
      const signer = await newSigner();
      const before = Date.now() + 24 * 60 * 60 * 1000;

      const result = await useCase.execute({
        signerToken: signer.accessToken!,
      });

      const after = Date.now() + 24 * 60 * 60 * 1000;
      const expiresAt = new Date(result.expiresAt).getTime();
      expect(expiresAt).toBeGreaterThanOrEqual(before - 1000);
      expect(expiresAt).toBeLessThanOrEqual(after + 1000);
    });
  });

  describe('Subject validation', () => {
    it('should reject an unknown signer token', async () => {
      await expect(
        useCase.execute({ signerToken: 'not-a-signer-token' }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.signing.signerNotFoundForToken',
      });
    });

    it('should reject an expired signer token', async () => {
      const signer = await newSigner({
        tokenExpiresAt: new Date(Date.now() - 1000),
      });

      await expect(
        useCase.execute({ signerToken: signer.accessToken! }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.signing.tokenExpired',
      });
    });

    it('should reject a signer that already signed', async () => {
      const signer = await newSigner({ status: SignerStatus.SIGNED });

      await expect(
        useCase.execute({ signerToken: signer.accessToken! }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.biometric.signerCannotVerify',
      });
    });

    it('should reject a signer id that does not exist or is no longer pending', async () => {
      await expect(
        useCase.execute({ signerId: '3b241101-e2bb-4255-8caf-4136c566a962' }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.biometric.signerNotFound',
      });
      const signed = await newSigner({ status: SignerStatus.SIGNED });
      await expect(
        useCase.execute({ signerId: signed.id }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.biometric.signerCannotVerify',
      });
      const declined = await newSigner({ status: SignerStatus.DECLINED });
      await expect(
        useCase.execute({ signerId: declined.id }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.biometric.signerCannotVerify',
      });
    });

    it('should reject a user that is not a member of the organization', async () => {
      const { members } = await createOrgWithMembers({ memberCount: 1 });
      const otherOrganization = await createOrganization();

      await expect(
        useCase.execute({
          organizationId: otherOrganization.id,
          userId: members[0].user.id,
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.biometric.memberNotFound',
      });
    });

    it('should reject generation without a subject', async () => {
      await expect(useCase.execute({} as any)).rejects.toMatchObject({
        status: 400,
        code: 'errors.biometric.subjectRequired',
      });
    });
  });

  describe('Transaction Handling', () => {
    it('should work with transaction', async () => {
      const signer = await newSigner();
      const transaction = await sequelize.transaction();

      try {
        const result = await useCase.execute(
          { signerToken: signer.accessToken! },
          transaction,
        );

        const verification = await biometricVerificationModel.findByPk(
          result.id,
          { transaction },
        );
        expect(verification).toBeDefined();

        await transaction.commit();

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
    it('should generate verification URL with token', async () => {
      const signer = await newSigner();

      const result = await useCase.execute({
        signerToken: signer.accessToken!,
      });

      expect(result.qrCodeDataUrl.length).toBeGreaterThan(100);
      expect(result.verificationUrl).toContain('/biometric-verification/');
      expect(result.verificationUrl).toContain(result.token);
    });
  });
});
