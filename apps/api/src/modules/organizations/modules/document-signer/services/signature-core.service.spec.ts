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
    afterLoad?: () => Promise<unknown>,
  ) =>
    sequelize.transaction(async (transaction) => {
      const signer = await SignatureRequestSigner.findByPk(signerId, {
        include: [{ model: SignatureRequest, as: 'signatureRequest' }],
        lock: { level: transaction.LOCK.UPDATE, of: SignatureRequestSigner },
        transaction,
      });
      // Simulates a concurrent change committed after the caller loaded the
      // signer (and its request) but before the core takes the request lock.
      await afterLoad?.();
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
    afterLoad?: () => Promise<unknown>,
  ) => {
    const before = bus.published.length;
    const signer = await SignatureRequestSigner.findByPk(signerId);
    const promise = signAs(signerId, overrides, afterLoad);
    await expect(promise).rejects.toThrow(error);
    await expect(promise).rejects.toThrow(message);
    expect(await Signature.count({ where: { signerId } })).toBe(0);
    const after = await SignatureRequestSigner.findByPk(signerId);
    expect(after?.status).toBe(signer?.status);
    expect(after?.signedAt).toEqual(signer?.signedAt);
    expect(bus.published.length).toBe(before);
    const request = await SignatureRequest.findByPk(signer!.signatureRequestId);
    return request!;
  };

  /** Request status/completedAt before the refused attempt must be kept. */
  const expectRequestUnchanged = async (
    signerId: string,
    run: () => Promise<SignatureRequest>,
  ) => {
    const signer = await SignatureRequestSigner.findByPk(signerId);
    const before = await SignatureRequest.findByPk(signer!.signatureRequestId);
    const after = await run();
    expect(after.status).toBe(before!.status);
    expect(after.completedAt).toEqual(before!.completedAt);
  };

  describe('refusals', () => {
    it('refuses a signer without biometric verification', async () => {
      const { signers } = await scenario(1);
      await signers[0].update({ biometricVerificationId: null });
      await expectRequestUnchanged(signers[0].id, () =>
        expectRefused(
          signers[0].id,
          BadRequestException,
          'Validação biométrica obrigatória. Por favor, valide sua identidade antes de assinar.',
        ),
      );
    });

    it('refuses a signer who already signed', async () => {
      const { signers } = await scenario(1);
      await signers[0].update({ status: SignerStatus.SIGNED });
      await expectRequestUnchanged(signers[0].id, () =>
        expectRefused(
          signers[0].id,
          BadRequestException,
          'Documento já foi assinado',
        ),
      );
    });

    it('refuses a signer who declined', async () => {
      const { signers } = await scenario(1);
      await signers[0].update({ status: SignerStatus.DECLINED });
      await expectRequestUnchanged(signers[0].id, () =>
        expectRefused(
          signers[0].id,
          BadRequestException,
          'Assinatura foi recusada',
        ),
      );
    });

    it('refuses a cancelled request (cancelledAt)', async () => {
      const { signers } = await scenario(1, { cancelledAt: new Date() });
      await expectRequestUnchanged(signers[0].id, () =>
        expectRefused(
          signers[0].id,
          BadRequestException,
          'Solicitação de assinatura foi cancelada',
        ),
      );
    });

    it('refuses a cancelled request (status)', async () => {
      const { signers } = await scenario(1, {
        status: SignatureRequestStatus.CANCELLED,
      });
      await expectRequestUnchanged(signers[0].id, () =>
        expectRefused(
          signers[0].id,
          BadRequestException,
          'Solicitação de assinatura foi cancelada',
        ),
      );
    });

    it('refuses a completed request', async () => {
      const { signers } = await scenario(1, {
        status: SignatureRequestStatus.COMPLETED,
      });
      await expectRequestUnchanged(signers[0].id, () =>
        expectRefused(
          signers[0].id,
          BadRequestException,
          'Solicitação já foi concluída',
        ),
      );
    });

    it('refuses a request past its expires_at', async () => {
      const { signers } = await scenario(1, {
        expiresAt: new Date(Date.now() - 1000),
      });
      await expectRequestUnchanged(signers[0].id, () =>
        expectRefused(
          signers[0].id,
          BadRequestException,
          'Esta solicitação de assinatura expirou',
        ),
      );
    });

    it('refuses a request marked expired', async () => {
      const { signers } = await scenario(1, {
        status: SignatureRequestStatus.EXPIRED,
      });
      await expectRequestUnchanged(signers[0].id, () =>
        expectRefused(
          signers[0].id,
          BadRequestException,
          'Esta solicitação de assinatura expirou',
        ),
      );
    });

    it('refuses an out-of-turn signer in a sequential request', async () => {
      const { signers } = await scenario(2, {
        flowType: SignatureFlowType.SEQUENTIAL,
      });
      await expectRequestUnchanged(signers[1].id, () =>
        expectRefused(
          signers[1].id,
          BadRequestException,
          'Ainda não é a sua vez de assinar',
        ),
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
      await expectRequestUnchanged(signers[0].id, () =>
        expectRefused(
          signers[0].id,
          NotFoundException,
          'Imagem de assinatura não encontrada',
          { signatureImageId: othersImage.id },
        ),
      );
    });

    it('refuses when the request is cancelled after the signer was loaded', async () => {
      const { signatureRequest, signers } = await scenario(1);
      const request = await expectRefused(
        signers[0].id,
        BadRequestException,
        'Solicitação de assinatura foi cancelada',
        {},
        () =>
          SignatureRequest.update(
            {
              status: SignatureRequestStatus.CANCELLED,
              cancelledAt: new Date(),
            },
            { where: { id: signatureRequest.id } },
          ),
      );
      expect(request.status).toBe(SignatureRequestStatus.CANCELLED);
      expect(request.completedAt).toBeNull();
    });

    it('refuses when the request expires after the signer was loaded', async () => {
      const { signatureRequest, signers } = await scenario(2);
      const request = await expectRefused(
        signers[0].id,
        BadRequestException,
        'Esta solicitação de assinatura expirou',
        {},
        () =>
          SignatureRequest.update(
            { status: SignatureRequestStatus.EXPIRED },
            { where: { id: signatureRequest.id } },
          ),
      );
      expect(request.status).toBe(SignatureRequestStatus.EXPIRED);
    });

    it('rejects a CPF that is not 11 digits (programming guard, not a user error)', async () => {
      const { signers } = await scenario(1);
      await expectRequestUnchanged(signers[0].id, () =>
        expectRefused(signers[0].id, Error, 'cpf', {
          cpf: '111.444.777-35',
          additionalValidation: { cpf: '111.444.777-35', codeType: 'email' },
        }),
      );
    });

    it('rejects additionalValidation without the validated CPF (programming guard)', async () => {
      const { signers } = await scenario(1);
      await expectRefused(signers[0].id, Error, 'cpf', {
        additionalValidation: { codeType: 'email' },
      });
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

    it('signs a request without an expiry date', async () => {
      const { signatureRequest, signers } = await scenario(1, {
        expiresAt: null,
      });

      const result = await signAs(signers[0].id);

      expect(result.requestCompleted).toBe(true);
      expect(
        (await SignatureRequest.findByPk(signatureRequest.id))?.status,
      ).toBe(SignatureRequestStatus.COMPLETED);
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
