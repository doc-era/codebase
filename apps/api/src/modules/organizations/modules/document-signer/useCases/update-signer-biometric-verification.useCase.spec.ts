import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { Sequelize } from 'sequelize-typescript';
import * as crypto from 'crypto';
import { UpdateSignerBiometricVerificationUseCase } from './update-signer-biometric-verification.useCase';
import BiometricVerification, {
  BiometricVerificationAttributes,
  BiometricVerificationStatus,
} from '../../../../../database/models/biometric-verification.model';
import { SignatureRequestSigner } from '../../../../../database/models/signature-request-signer.model';
import {
  createExternalSigner,
  createSignatureRequestScenario,
} from '../../../../../../tests/helpers/signature-request';

describe('UpdateSignerBiometricVerificationUseCase', () => {
  let module: TestingModule;
  let useCase: UpdateSignerBiometricVerificationUseCase;
  let sequelize: Sequelize;
  let biometricVerificationModel: typeof BiometricVerification;
  let signerModel: typeof SignatureRequestSigner;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [UpdateSignerBiometricVerificationUseCase],
    }).compile();

    useCase = module.get(UpdateSignerBiometricVerificationUseCase);
    sequelize = module.get<Sequelize>(Sequelize);
    biometricVerificationModel = sequelize.models
      .BiometricVerification as typeof BiometricVerification;
    signerModel = sequelize.models
      .SignatureRequestSigner as typeof SignatureRequestSigner;
  });

  afterAll(async () => {
    await module.close();
  });

  const completedVerification = (
    data: Partial<BiometricVerificationAttributes>,
  ) =>
    biometricVerificationModel.create({
      token: crypto.randomBytes(32).toString('hex'),
      verificationStatus: BiometricVerificationStatus.COMPLETED,
      isMatch: true,
      expiresAt: new Date(Date.now() + 3600000),
      usedAt: new Date(),
      notificationSent: false,
      ...data,
    });

  it('should attach a verification generated for this signer and consume it', async () => {
    const signer = await createExternalSigner(
      await createSignatureRequestScenario(),
    );
    const verification = await completedVerification({
      signatureRequestSignerId: signer.id,
    });

    const result = await useCase.execute({
      token: signer.accessToken!,
      biometricVerificationId: verification.id,
    });

    expect(result.success).toBe(true);
    await signer.reload();
    expect(signer.biometricVerificationId).toBe(verification.id);
    await verification.reload();
    expect(verification.consumedAt).not.toBeNull();
  });

  it("should reject another signer's verification", async () => {
    const request = await createSignatureRequestScenario();
    const victim = await createExternalSigner(request);
    const attacker = await createExternalSigner(request);
    const attackersVerification = await completedVerification({
      signatureRequestSignerId: attacker.id,
    });

    await expect(
      useCase.execute({
        token: victim.accessToken!,
        biometricVerificationId: attackersVerification.id,
      }),
    ).rejects.toThrow(
      'Esta verificação biométrica não pertence a este assinante',
    );

    const reloaded = await signerModel.findByPk(victim.id);
    expect(reloaded?.biometricVerificationId).toBeNull();
  });

  it('should reject an unbound (legacy) verification', async () => {
    const signer = await createExternalSigner(
      await createSignatureRequestScenario(),
    );
    const verification = await completedVerification({});

    await expect(
      useCase.execute({
        token: signer.accessToken!,
        biometricVerificationId: verification.id,
      }),
    ).rejects.toMatchObject({ status: 400, code: 'errors.biometric.notOwned' });
  });

  it('should reject a verification that was already consumed', async () => {
    const signer = await createExternalSigner(
      await createSignatureRequestScenario(),
    );
    const verification = await completedVerification({
      signatureRequestSignerId: signer.id,
    });

    await useCase.execute({
      token: signer.accessToken!,
      biometricVerificationId: verification.id,
    });

    await expect(
      useCase.execute({
        token: signer.accessToken!,
        biometricVerificationId: verification.id,
      }),
    ).rejects.toThrow('Esta verificação biométrica já foi utilizada');
  });

  it('should reject a verification that did not match', async () => {
    const signer = await createExternalSigner(
      await createSignatureRequestScenario(),
    );
    const verification = await completedVerification({
      signatureRequestSignerId: signer.id,
      isMatch: false,
    });

    await expect(
      useCase.execute({
        token: signer.accessToken!,
        biometricVerificationId: verification.id,
      }),
    ).rejects.toMatchObject({ status: 400, code: 'errors.biometric.noMatch' });
  });

  describe('attachToSigner (portal: signer already authorized by the caller)', () => {
    it('attaches a completed match bound to the signer and consumes it', async () => {
      const signer = await createExternalSigner(
        await createSignatureRequestScenario(),
      );
      const verification = await completedVerification({
        signatureRequestSignerId: signer.id,
      });

      await sequelize.transaction((t) =>
        useCase.attachToSigner(signer, verification.id, t),
      );

      expect((await signer.reload()).biometricVerificationId).toBe(
        verification.id,
      );
      expect((await verification.reload()).consumedAt).not.toBeNull();
    });

    it("applies the same rules: another signer's, consumed or failed verifications are refused", async () => {
      const request = await createSignatureRequestScenario();
      const signer = await createExternalSigner(request);
      const other = await createExternalSigner(request);
      const attach = (id: string) =>
        sequelize.transaction((t) => useCase.attachToSigner(signer, id, t));

      const foreign = await completedVerification({
        signatureRequestSignerId: other.id,
      });
      await expect(attach(foreign.id)).rejects.toThrow(
        'Esta verificação biométrica não pertence a este assinante',
      );
      const consumed = await completedVerification({
        signatureRequestSignerId: signer.id,
        consumedAt: new Date(),
      });
      await expect(attach(consumed.id)).rejects.toThrow(
        'Esta verificação biométrica já foi utilizada',
      );
      const failed = await completedVerification({
        signatureRequestSignerId: signer.id,
        verificationStatus: BiometricVerificationStatus.FAILED,
      });
      await expect(attach(failed.id)).rejects.toThrow(
        'A verificação biométrica ainda não foi concluída',
      );
      expect((await signer.reload()).biometricVerificationId).toBeNull();
      expect((await foreign.reload()).consumedAt).toBeNull();
    });
  });
});
