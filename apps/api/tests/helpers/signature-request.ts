import * as crypto from 'crypto';
import { createOrganization } from '../factories/organization.factory';
import { createUser } from '../factories/user.factory';
import { createOrganizationMember } from '../factories/organizationMember.factory';
import { createStorageFile } from '../factories/storageFile.factory';
import { createDocument } from '../factories/document.factory';
import { createDocumentVersion } from '../factories/documentVersion.factory';
import { createSignatureRequest } from '../factories/signature-request.factory';
import { createSignatureRequestSigner } from '../factories/signature-request-signer.factory';
import { generateUniqueEmail } from './email';
import { generateUniqueOrgName } from './organization';
import {
  SignatureRequest,
  SignatureRequestAttributes,
} from '../../src/database/models/signature-request.model';
import {
  SignatureRequestSigner,
  SignatureRequestSignerAttributes,
} from '../../src/database/models/signature-request-signer.model';

/**
 * Creates an organization, a requester, a document with one version and a
 * signature request on it.
 */
export const createSignatureRequestScenario = async ({
  request,
}: {
  request?: Partial<SignatureRequestAttributes>;
} = {}): Promise<SignatureRequest> => {
  const organization = await createOrganization({
    data: { name: generateUniqueOrgName() },
  });
  const requester = await createUser({
    data: { email: generateUniqueEmail('requester') },
  });
  await createOrganizationMember({
    data: { organizationId: organization.id, userId: requester.id },
  });
  const storageFile = await createStorageFile({
    data: { originalFilename: 'test.pdf' },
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

  return createSignatureRequest({
    data: {
      organizationId: organization.id,
      documentId: document.id,
      documentVersionId: version.id,
      requestedByUserId: requester.id,
      ...request,
    },
  });
};

/** Adds an external signer with a fresh access token to a signature request. */
export const createExternalSigner = (
  signatureRequest: SignatureRequest,
  data?: Partial<SignatureRequestSignerAttributes>,
): Promise<SignatureRequestSigner> =>
  createSignatureRequestSigner({
    data: {
      signatureRequestId: signatureRequest.id,
      userId: null,
      email: generateUniqueEmail('external'),
      isExternal: true,
      accessToken: crypto.randomBytes(32).toString('hex'),
      ...data,
    },
  });
