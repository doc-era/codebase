import { AmqpConnection } from '@golevelup/nestjs-rabbitmq';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { TestingModule } from '@nestjs/testing';
import { Sequelize } from 'sequelize-typescript';
import * as crypto from 'crypto';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { InMemoryBus } from '../../../../../../tests/helpers/in-memory-bus';
import {
  createExternalSigner,
  createSignatureRequestScenario,
} from '../../../../../../tests/helpers/signature-request';
import { createStorageFile } from '../../../../../../tests/factories/storageFile.factory';
import {
  SignatureFlowType,
  SignatureRequest,
  SignatureRequestStatus,
} from '../../../../../database/models/signature-request.model';
import {
  SignatureRequestSigner,
  SignerStatus,
} from '../../../../../database/models/signature-request-signer.model';
import {
  Signature,
  SignatureAuthMethod,
} from '../../../../../database/models/signature.model';
import BiometricVerification, {
  BiometricVerificationStatus,
} from '../../../../../database/models/biometric-verification.model';
import SignatureImage, {
  SignatureImageType,
} from '../../../../../database/models/signature-image.model';
import { DocumentSignedPublisher } from '../events/documentSigned.publisher';
import { SignatureRequestCompletedPublisher } from '../events/signatureRequestCompleted.publisher';
import {
  SignAsSignerParams,
  SignatureCoreService,
} from './signature-core.service';

const CPF = '11144477735';

describe('SignatureCoreService', () => {
  let module: TestingModule;
  let core: SignatureCoreService;
  let sequelize: Sequelize;
  let bus: InMemoryBus;

  beforeAll(async () => {
    bus = new InMemoryBus();
    module = await createTestModuleBuilder({
      providers: [
        SignatureCoreService,
        DocumentSignedPublisher,
        SignatureRequestCompletedPublisher,
      ],
    })
      .overrideProvider(AmqpConnection)
      .useValue(bus.connection)
      .compile();
    core = module.get(SignatureCoreService);
    sequelize = module.get(Sequelize);
  });

  afterAll(async () => {
    await module.close();
  });

  const biometric = () =>
    BiometricVerification.create({
      token: crypto.randomBytes(32).toString('hex'),
      verificationStatus: BiometricVerificationStatus.COMPLETED,
      isMatch: true,
      expiresAt: new Date(Date.now() + 3600000),
      usedAt: new Date(),
      notificationSent: false,
    });

  /** Request with `count` biometric-verified external signers (orders 0..n-1). */
  const scenario = async (
    count: number,
    request: Partial<SignatureRequest> = {},
  ) => {
    const signatureRequest = await createSignatureRequestScenario({ request });
    const signers: SignatureRequestSigner[] = [];
    for (let order = 0; order < count; order++) {
      signers.push(
        await createExternalSigner(signatureRequest, {
          order,
          biometricVerificationId: (await biometric()).id,
        }),
      );
    }
    return { signatureRequest, signers };
  };

  /** Loads + locks the signer the way callers must, then signs. */
  const signAs = (
    signerId: string,
    overrides: Partial<Omit<SignAsSignerParams, 'signer'>> = {},
  ) =>
    sequelize.transaction(async (transaction) => {
      const signer = await SignatureRequestSigner.findByPk(signerId, {
        include: [{ model: SignatureRequest, as: 'signatureRequest' }],
        lock: { level: transaction.LOCK.UPDATE, of: SignatureRequestSigner },
        transaction,
      });
      return core.signAsSigner(
        {
          signer: signer!,
          cpf: CPF,
          authenticationMethod: SignatureAuthMethod.EXTERNAL_EMAIL_CODE,
          metadata: { accessCodeId: 'code-1', verifiedAt: 'now' },
          additionalValidation: { cpf: CPF, codeType: 'email' },
          ipAddress: '10.0.0.1',
          userAgent: 'jest-core',
          ...overrides,
        },
        transaction,
      );
    });

  const expectRefused = async (
    signerId: string,
    error: new (...args: never[]) => Error,
    message: string,
    overrides: Partial<Omit<SignAsSignerParams, 'signer'>> = {},
  ) => {
    const before = bus.published.length;
    const signer = await SignatureRequestSigner.findByPk(signerId);
    const promise = signAs(signerId, overrides);
    await expect(promise).rejects.toThrow(error);
    await expect(promise).rejects.toThrow(message);
    expect(await Signature.count({ where: { signerId } })).toBe(0);
    const after = await SignatureRequestSigner.findByPk(signerId);
    expect(after?.status).toBe(signer?.status);
    expect(after?.signedAt).toEqual(signer?.signedAt);
    expect(bus.published.length).toBe(before);
  };

  describe('refusals', () => {
    it('refuses a signer without biometric verification', async () => {
      const { signers } = await scenario(1);
      await signers[0].update({ biometricVerificationId: null });
      await expectRefused(
        signers[0].id,
        BadRequestException,
        'Validação biométrica obrigatória. Por favor, valide sua identidade antes de assinar.',
      );
    });

    it('refuses a signer who already signed', async () => {
      const { signers } = await scenario(1);
      await signers[0].update({ status: SignerStatus.SIGNED });
      await expectRefused(
        signers[0].id,
        BadRequestException,
        'Documento já foi assinado',
      );
    });

    it('refuses a signer who declined', async () => {
      const { signers } = await scenario(1);
      await signers[0].update({ status: SignerStatus.DECLINED });
      await expectRefused(
        signers[0].id,
        BadRequestException,
        'Assinatura foi recusada',
      );
    });

    it('refuses a cancelled request (cancelledAt)', async () => {
      const { signers } = await scenario(1, { cancelledAt: new Date() });
      await expectRefused(
        signers[0].id,
        BadRequestException,
        'Solicitação de assinatura foi cancelada',
      );
    });

    it('refuses a cancelled request (status)', async () => {
      const { signers } = await scenario(1, {
        status: SignatureRequestStatus.CANCELLED,
      });
      await expectRefused(
        signers[0].id,
        BadRequestException,
        'Solicitação de assinatura foi cancelada',
      );
    });

    it('refuses a completed request', async () => {
      const { signers } = await scenario(1, {
        status: SignatureRequestStatus.COMPLETED,
      });
      await expectRefused(
        signers[0].id,
        BadRequestException,
        'Solicitação já foi concluída',
      );
    });

    it('refuses a request past its expires_at', async () => {
      const { signers } = await scenario(1, {
        expiresAt: new Date(Date.now() - 1000),
      });
      await expectRefused(
        signers[0].id,
        BadRequestException,
        'Esta solicitação de assinatura expirou',
      );
    });

    it('refuses a request marked expired', async () => {
      const { signers } = await scenario(1, {
        status: SignatureRequestStatus.EXPIRED,
      });
      await expectRefused(
        signers[0].id,
        BadRequestException,
        'Esta solicitação de assinatura expirou',
      );
    });

    it('refuses an out-of-turn signer in a sequential request', async () => {
      const { signers } = await scenario(2, {
        flowType: SignatureFlowType.SEQUENTIAL,
      });
      await expectRefused(
        signers[1].id,
        BadRequestException,
        'Ainda não é a sua vez de assinar',
      );
    });

    it('refuses a signature image owned by someone else', async () => {
      const { signers } = await scenario(2);
      const storageFile = await createStorageFile({
        data: { originalFilename: 'signature.png' },
      });
      const othersImage = await SignatureImage.create({
        storageFileId: storageFile.id,
        type: SignatureImageType.DRAW,
        metadata: {},
        signerId: signers[1].id,
      });
      await expectRefused(
        signers[0].id,
        NotFoundException,
        'Imagem de assinatura não encontrada',
        { signatureImageId: othersImage.id },
      );
    });
  });

  describe('signing', () => {
    const publishedSince = (before: number) => bus.published.slice(before);

    it('records the evidence, publishes document.signed and moves the request to in progress', async () => {
      const { signatureRequest, signers } = await scenario(2);
      const before = bus.published.length;

      const result = await signAs(signers[0].id);

      expect(result.requestCompleted).toBe(false);
      const signature = await Signature.findByPk(result.signatureId);
      expect(signature?.signatureRequestId).toBe(signatureRequest.id);
      expect(signature?.signerId).toBe(signers[0].id);
      expect(signature?.userId).toBeNull();
      expect(signature?.certificateId).toBeNull();
      expect(signature?.authenticationMethod).toBe(
        SignatureAuthMethod.EXTERNAL_EMAIL_CODE,
      );
      expect(signature?.metadata).toEqual({
        accessCodeId: 'code-1',
        verifiedAt: 'now',
      });
      expect(signature?.additionalValidation).toEqual({
        cpf: CPF,
        codeType: 'email',
      });
      expect(signature?.ipAddress).toBe('10.0.0.1');
      expect(signature?.userAgent).toBe('jest-core');

      await signers[0].reload();
      expect(signers[0].status).toBe(SignerStatus.SIGNED);
      expect(signers[0].signedAt).toBeInstanceOf(Date);
      expect(
        (await SignatureRequest.findByPk(signatureRequest.id))?.status,
      ).toBe(SignatureRequestStatus.IN_PROGRESS);

      expect(publishedSince(before)).toEqual([
        expect.objectContaining({
          routingKey: 'document.signed',
          message: {
            signatureRequestId: signatureRequest.id,
            signerId: signers[0].id,
            signatureId: result.signatureId,
            email: signers[0].email,
          },
        }),
      ]);
    });

    it('stores the signer-owned signature image', async () => {
      const { signers } = await scenario(1);
      const storageFile = await createStorageFile({
        data: { originalFilename: 'signature.png' },
      });
      const image = await SignatureImage.create({
        storageFileId: storageFile.id,
        type: SignatureImageType.DRAW,
        metadata: {},
        signerId: signers[0].id,
      });

      await signAs(signers[0].id, { signatureImageId: image.id });

      await signers[0].reload();
      expect(signers[0].signatureImageId).toBe(image.id);
    });

    it('completes the request on the last signature and publishes both events', async () => {
      const { signatureRequest, signers } = await scenario(2, {
        flowType: SignatureFlowType.SEQUENTIAL,
      });
      await signAs(signers[0].id);
      const before = bus.published.length;

      const result = await signAs(signers[1].id);

      expect(result.requestCompleted).toBe(true);
      const completed = await SignatureRequest.findByPk(signatureRequest.id);
      expect(completed?.status).toBe(SignatureRequestStatus.COMPLETED);
      expect(completed?.completedAt).toBeInstanceOf(Date);
      expect(publishedSince(before).map((p) => p.routingKey)).toEqual([
        'document.signed',
        'signature-request.completed',
      ]);
      expect(publishedSince(before)[1].message).toEqual({
        signatureRequestId: signatureRequest.id,
        organizationId: signatureRequest.organizationId,
        documentId: signatureRequest.documentId,
        documentVersionId: signatureRequest.documentVersionId,
      });
    });
  });
});
