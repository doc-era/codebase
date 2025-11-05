import { randomUUID } from 'node:crypto';
import { SignatureRequestSigner, SignatureRequestSignerAttributes, SignerStatus } from '../../src/database/models/signature-request-signer.model';

export const buildSignatureRequestSigner = ({
  data,
}: {
  data?: Partial<SignatureRequestSignerAttributes>;
} = {}) => {
  const isExternal = data?.isExternal ?? true;
  
  return SignatureRequestSigner.build({
    email: `signer-${randomUUID()}@test.com`,
    name: 'Test Signer',
    status: SignerStatus.PENDING,
    order: 0,
    isExternal,
    accessToken: randomUUID(),
    tokenExpiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30), // 30 days
    signedAt: null,
    declinedAt: null,
    declineReason: null,
    notifiedAt: null,
    ...data,
  });
};

export const createSignatureRequestSigner = async ({
  data,
}: {
  data?: Partial<SignatureRequestSignerAttributes>;
} = {}): Promise<SignatureRequestSigner> => {
  return await buildSignatureRequestSigner({ data }).save();
};

