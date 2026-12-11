import { TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { validateDto } from '../../../../../../tests/helpers/validation';
import { UpdateSignerLanguageByTokenUseCase } from './update-signer-language-by-token.useCase';
import { UpdateSignerLanguageDto } from '../dto/update-signer-language.dto';
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { createDocument } from '../../../../../../tests/factories/document.factory';
import { createDocumentVersion } from '../../../../../../tests/factories/documentVersion.factory';
import { createStorageFile } from '../../../../../../tests/factories/storageFile.factory';
import { createSignatureRequest } from '../../../../../../tests/factories/signature-request.factory';
import { createSignatureRequestSigner } from '../../../../../../tests/factories/signature-request-signer.factory';
import { SignatureRequestStatus } from '../../../../../database/models/signature-request.model';
import { SignatureRequestSigner } from '../../../../../database/models/signature-request-signer.model';

describe('UpdateSignerLanguageByTokenUseCase', () => {
  let useCase: UpdateSignerLanguageByTokenUseCase;
  let module: TestingModule;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [UpdateSignerLanguageByTokenUseCase],
    }).compile();
    useCase = module.get(UpdateSignerLanguageByTokenUseCase);
  });

  afterAll(async () => {
    await module.close();
  });

  const setup = async (
    request: Record<string, unknown> = {},
    signer: Record<string, unknown> = {},
  ) => {
    const organization = await createOrganization();
    const user = await createUser();
    await createOrganizationMember({
      data: { organizationId: organization.id, userId: user.id },
    });
    const storageFile = await createStorageFile({
      data: {
        organizationId: organization.id,
        uploadedBy: user.id,
        key: `documents/${randomUUID()}.pdf`,
      },
    });
    const document = await createDocument({
      data: { organizationId: organization.id, createdByUserId: user.id },
    });
    const documentVersion = await createDocumentVersion({
      data: {
        documentId: document.id,
        storageFileId: storageFile.id,
        uploadedByUserId: user.id,
      },
    });
    const signatureRequest = await createSignatureRequest({
      data: {
        documentId: document.id,
        documentVersionId: documentVersion.id,
        organizationId: organization.id,
        requestedByUserId: user.id,
        status: SignatureRequestStatus.PENDING,
        ...request,
      },
    });
    return createSignatureRequestSigner({
      data: {
        signatureRequestId: signatureRequest.id,
        isExternal: true,
        ...signer,
      },
    });
  };

  it('updates the signer language', async () => {
    const signer = await setup();
    await useCase.execute({ token: signer.accessToken, language: 'en' });
    const stored = await SignatureRequestSigner.findByPk(signer.id);
    expect(stored?.language).toBe('en');
  });

  it('throws NotFoundException for an unknown token', async () => {
    await expect(
      useCase.execute({ token: 'invalid-token', language: 'en' }),
    ).rejects.toMatchObject({
      status: 404,
      code: 'errors.signing.signerLinkInvalidOrNotFound',
    });
  });

  it('throws BadRequestException for an expired token without changing anything', async () => {
    const signer = await setup(
      {},
      { tokenExpiresAt: new Date(Date.now() - 1000) },
    );
    await expect(
      useCase.execute({ token: signer.accessToken, language: 'en' }),
    ).rejects.toThrow('Token de assinatura expirado');
    const stored = await SignatureRequestSigner.findByPk(signer.id);
    expect(stored?.language).toBeNull();
  });

  it('throws BadRequestException for a cancelled request', async () => {
    const signer = await setup({
      status: SignatureRequestStatus.CANCELLED,
      cancelledAt: new Date(),
    });
    await expect(
      useCase.execute({ token: signer.accessToken, language: 'en' }),
    ).rejects.toMatchObject({
      status: 400,
      code: 'errors.signing.requestCancelled',
    });
  });

  it('rejects an unsupported language through the validation pipe', async () => {
    const outcome = await validateDto(UpdateSignerLanguageDto, {
      language: 'pt',
    });
    expect(outcome).toEqual({
      ok: false,
      keys: ['validation.invalidLanguage'],
    });
  });

  it('accepts a supported language through the validation pipe', async () => {
    const outcome = await validateDto(UpdateSignerLanguageDto, {
      language: 'pt-BR',
    });
    expect(outcome.ok).toBe(true);
  });
});
