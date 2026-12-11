import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { DeclineSignatureUseCase } from './decline-signature.useCase';
import { randomUUID } from 'node:crypto';
import { DeclineSignatureByTokenUseCase } from './decline-signature-by-token.useCase';
import {
  SignatureRequest,
  SignatureRequestStatus,
  SignatureFlowType,
} from '../../../../../database/models/signature-request.model';
import {
  SignatureRequestSigner,
  SignerStatus,
} from '../../../../../database/models/signature-request-signer.model';
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createDocument } from '../../../../../../tests/factories/document.factory';
import { createDocumentVersion } from '../../../../../../tests/factories/documentVersion.factory';
import { createStorageFile } from '../../../../../../tests/factories/storageFile.factory';
import { createSignatureRequest } from '../../../../../../tests/factories/signature-request.factory';
import { createSignatureRequestSigner } from '../../../../../../tests/factories/signature-request-signer.factory';

describe('DeclineSignatureByTokenUseCase', () => {
  let module: TestingModule;
  let useCase: DeclineSignatureByTokenUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [DeclineSignatureUseCase, DeclineSignatureByTokenUseCase],
    }).compile();

    useCase = module.get(DeclineSignatureByTokenUseCase);
  });

  afterAll(async () => {
    await module.close();
  });

  const createRequestWithSigner = async (
    signerData: Partial<SignatureRequestSigner> = {},
  ) => {
    const organization = await createOrganization();
    const requester = await createUser();
    const storageFile = await createStorageFile({
      data: { organizationId: organization.id, uploadedBy: requester.id },
    });
    const document = await createDocument({
      data: {
        organizationId: organization.id,
        name: 'Test Document',
        createdByUserId: requester.id,
      },
    });
    const version = await createDocumentVersion({
      data: {
        documentId: document.id,
        versionNumber: 1,
        storageFileId: storageFile.id,
        uploadedByUserId: requester.id,
      },
    });
    const signatureRequest: SignatureRequest = await createSignatureRequest({
      data: {
        organizationId: organization.id,
        documentId: document.id,
        documentVersionId: version.id,
        requestedByUserId: requester.id,
        status: SignatureRequestStatus.PENDING,
        flowType: SignatureFlowType.PARALLEL,
      },
    });
    const signer = await createSignatureRequestSigner({
      data: {
        signatureRequestId: signatureRequest.id,
        accessToken: randomUUID(),
        ...signerData,
      },
    });
    const otherSigner = await createSignatureRequestSigner({
      data: { signatureRequestId: signatureRequest.id, order: 1 },
    });

    return { signatureRequest, signer, otherSigner };
  };

  it('declines only the signer that owns the access token', async () => {
    const { signer, otherSigner } = await createRequestWithSigner();

    const result = await useCase.execute({
      token: signer.accessToken,
      reason: 'Document has errors',
    });

    expect(result.signerId).toBe(signer.id);
    expect(result.status).toBe(SignerStatus.DECLINED);

    await signer.reload();
    await otherSigner.reload();
    expect(signer.status).toBe(SignerStatus.DECLINED);
    expect(signer.declineReason).toBe('Document has errors');
    expect(otherSigner.status).toBe(SignerStatus.PENDING);
  });

  it('rejects an unknown token without touching any signer', async () => {
    const { signer } = await createRequestWithSigner();

    await expect(
      useCase.execute({ token: randomUUID(), reason: 'nope' }),
    ).rejects.toMatchObject({
      status: 404,
      code: 'errors.signing.signerLinkInvalidOrNotFound',
    });

    await signer.reload();
    expect(signer.status).toBe(SignerStatus.PENDING);
  });

  it('rejects an expired token', async () => {
    const { signer } = await createRequestWithSigner({
      tokenExpiresAt: new Date(Date.now() - 1000),
    });

    await expect(
      useCase.execute({ token: signer.accessToken, reason: 'late' }),
    ).rejects.toMatchObject({
      status: 400,
      code: 'errors.signing.tokenExpired',
    });

    await signer.reload();
    expect(signer.status).toBe(SignerStatus.PENDING);
  });

  it('rejects when the signer already signed', async () => {
    const { signer } = await createRequestWithSigner({
      status: SignerStatus.SIGNED,
      signedAt: new Date(),
    });

    await expect(
      useCase.execute({ token: signer.accessToken, reason: 'changed mind' }),
    ).rejects.toMatchObject({
      status: 400,
      code: 'errors.portal.signatures.declineAlreadySigned',
    });
  });
});
