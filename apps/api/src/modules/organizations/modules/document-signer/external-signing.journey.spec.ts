import { AmqpConnection } from '@golevelup/nestjs-rabbitmq';
import { TestingModule } from '@nestjs/testing';
import { S3Client } from '@aws-sdk/client-s3';
import * as crypto from 'crypto';
import { createTestModuleBuilder } from '../../../../../tests/utils/createTestModule';
import { MockEmailModule } from '../../../../../tests/mocks/email.mockModule';
import { InMemoryBus } from '../../../../../tests/helpers/in-memory-bus';
import {
  createExternalSigner,
  createSignatureRequestScenario,
} from '../../../../../tests/helpers/signature-request';
import { SigningAccessCodeEmailUseCase } from '../../../email/emails/signingAccessCode.useCase';
import {
  SignatureFlowType,
  SignatureRequest,
  SignatureRequestStatus,
} from '../../../../database/models/signature-request.model';
import {
  SignatureRequestSigner,
  SignerStatus,
} from '../../../../database/models/signature-request-signer.model';
import {
  AccessCodeType,
  SignatureAccessCode,
} from '../../../../database/models/signature-access-code.model';
import {
  Signature,
  SignatureAuthMethod,
} from '../../../../database/models/signature.model';
import BiometricVerification, {
  BiometricVerificationStatus,
} from '../../../../database/models/biometric-verification.model';
import { RequestSigningCodeUseCase } from './useCases/request-signing-code.useCase';
import { VerifySigningCodeUseCase } from './useCases/verify-signing-code.useCase';
import { UpdateSignerBiometricVerificationUseCase } from './useCases/update-signer-biometric-verification.useCase';
import { ExecuteExternalSignatureUseCase } from './useCases/execute-external-signature.useCase';
import { SignatureRequestCompletedPublisher } from './events/signatureRequestCompleted.publisher';

// Valid CPF: 111.444.777-35
const CPF = '11144477735';

describe('Journey: external signing (token + e-mail code) over the event bus', () => {
  let module: TestingModule;
  let bus: InMemoryBus;

  beforeAll(async () => {
    bus = new InMemoryBus();
    module = await createTestModuleBuilder({
      imports: [MockEmailModule],
      providers: [
        RequestSigningCodeUseCase,
        VerifySigningCodeUseCase,
        UpdateSignerBiometricVerificationUseCase,
        ExecuteExternalSignatureUseCase,
        SignatureRequestCompletedPublisher,
      ],
    })
      .overrideProvider(AmqpConnection)
      .useValue(bus.connection)
      .overrideProvider('S3_PRESIGN_CLIENT')
      .useValue(
        new S3Client({
          region: 'us-east-1',
          credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
        }),
      )
      .compile();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await module.close();
  });

  const requestWithSigners = async (
    flowType: SignatureFlowType,
    count: number,
  ) => {
    const request = await createSignatureRequestScenario({
      request: { flowType },
    });
    const signers: SignatureRequestSigner[] = [];
    for (let order = 0; order < count; order++) {
      signers.push(
        await createExternalSigner(request, {
          name: `Externo ${order}`,
          order,
          tokenExpiresAt: new Date(Date.now() + 86400000),
        }),
      );
    }
    return { request, signers };
  };

  /** request code -> verify code -> attach biometric -> execute with CPF */
  const sign = async (
    signer: SignatureRequestSigner,
    { ipAddress, userAgent }: { ipAddress: string; userAgent: string },
  ) => {
    const token = signer.accessToken!;

    const emails = jest.spyOn(
      module.get(SigningAccessCodeEmailUseCase),
      'execute',
    );
    await module
      .get(RequestSigningCodeUseCase)
      .execute({ token, email: signer.email, ipAddress });
    expect(emails).toHaveBeenLastCalledWith(
      expect.objectContaining({ to: signer.email }),
    );

    const codeRow = await SignatureAccessCode.findOne({
      where: {
        signerId: signer.id,
        codeType: AccessCodeType.SIGNING,
        usedAt: null,
      },
    });
    const verified = await module
      .get(VerifySigningCodeUseCase)
      .execute({ token, code: codeRow!.accessCode, ipAddress });
    expect(verified.canSign).toBe(true);

    const verification = await BiometricVerification.create({
      token: crypto.randomBytes(32).toString('hex'),
      verificationStatus: BiometricVerificationStatus.COMPLETED,
      isMatch: true,
      similarityScore: 98.5,
      confidenceScore: 99.5,
      expiresAt: new Date(Date.now() + 3600000),
      usedAt: new Date(),
      notificationSent: false,
      signatureRequestSignerId: signer.id,
    });
    await module.get(UpdateSignerBiometricVerificationUseCase).execute({
      token,
      biometricVerificationId: verification.id,
    });

    const result = await module.get(ExecuteExternalSignatureUseCase).execute({
      token,
      sessionToken: verified.sessionToken,
      cpf: CPF,
      ipAddress,
      userAgent,
    });
    return { ...result, verification, codeRow: codeRow! };
  };

  it('signs a parallel request with two external signers and completes it', async () => {
    const { request, signers } = await requestWithSigners(
      SignatureFlowType.PARALLEL,
      2,
    );
    const [first, second] = signers;
    const completedEvents = () =>
      bus.published.filter(
        (p) => p.routingKey === 'signature-request.completed',
      ).length;
    const completedBefore = completedEvents();

    const firstResult = await sign(first, {
      ipAddress: '200.100.50.1',
      userAgent: 'jest-agent-1',
    });
    expect(firstResult.success).toBe(true);
    expect((await SignatureRequest.findByPk(request.id))?.status).toBe(
      SignatureRequestStatus.IN_PROGRESS,
    );
    expect(completedEvents()).toBe(completedBefore);

    const secondResult = await sign(second, {
      ipAddress: '200.100.50.2',
      userAgent: 'jest-agent-2',
    });

    const completed = await SignatureRequest.findByPk(request.id);
    expect(completed?.status).toBe(SignatureRequestStatus.COMPLETED);
    expect(completed?.completedAt).toBeInstanceOf(Date);
    expect(completedEvents()).toBe(completedBefore + 1);
    expect(bus.published.at(-1)?.message).toEqual(
      expect.objectContaining({
        signatureRequestId: request.id,
        organizationId: request.organizationId,
        documentId: request.documentId,
        documentVersionId: request.documentVersionId,
      }),
    );

    const evidence = [
      [firstResult, '200.100.50.1', 'jest-agent-1'],
      [secondResult, '200.100.50.2', 'jest-agent-2'],
    ] as const;
    for (const [result, ip, ua] of evidence) {
      const signature = await Signature.findByPk(result.signatureId);
      expect(signature?.metadata?.accessCodeId).toBe(result.codeRow.id);
      const verifiedAt = signature?.metadata?.verifiedAt as string;
      expect(new Date(verifiedAt).toISOString()).toBe(verifiedAt);
      await result.codeRow.reload();
      expect(result.codeRow.sessionUsedAt).toBeInstanceOf(Date);
      expect(signature?.authenticationMethod).toBe(
        SignatureAuthMethod.EXTERNAL_EMAIL_CODE,
      );
      expect(signature?.additionalValidation).toEqual({
        cpf: CPF,
        codeType: 'email',
      });
      expect(signature?.ipAddress).toBe(ip);
      expect(signature?.userAgent).toBe(ua);
    }
    for (const [i, signer] of signers.entries()) {
      await signer.reload();
      expect(signer.biometricVerificationId).toBe(
        evidence[i][0].verification.id,
      );
      expect(signer.status).toBe(SignerStatus.SIGNED);
      expect(signer.signedAt).toBeInstanceOf(Date);
    }
  });

  describe('sequential request (gaps pinned before the shared signing core)', () => {
    it('does not publish document.signed after an external signature', async () => {
      const { signers } = await requestWithSigners(
        SignatureFlowType.SEQUENTIAL,
        2,
      );
      const before = bus.routingKeys().length;

      await sign(signers[0], { ipAddress: '200.100.50.3', userAgent: 'jest' });

      // Task 2 flips this: the external flow must publish document.signed
      // (as AuthenticateAndSignUseCase does) so the next signer is invited.
      const published = bus.routingKeys().slice(before);
      expect(published).not.toContain('document.signed');
      expect(published).toEqual([]);
    });

    it('lets a signer sign out of turn', async () => {
      const { request, signers } = await requestWithSigners(
        SignatureFlowType.SEQUENTIAL,
        2,
      );

      // Task 2 flips this: signer order 1 must be refused ("Ainda não é a sua
      // vez de assinar") while signer order 0 is still pending.
      const result = await sign(signers[1], {
        ipAddress: '200.100.50.4',
        userAgent: 'jest',
      });
      expect(result.success).toBe(true);

      await signers[0].reload();
      expect(signers[0].status).toBe(SignerStatus.PENDING);
      expect((await SignatureRequest.findByPk(request.id))?.status).toBe(
        SignatureRequestStatus.IN_PROGRESS,
      );
    });
  });
});
