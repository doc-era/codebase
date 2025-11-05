import { randomUUID } from 'node:crypto';
import { SignatureRequest, SignatureRequestAttributes, SignatureRequestStatus, SignatureFlowType } from '../../src/database/models/signature-request.model';

export const buildSignatureRequest = ({
  data,
}: {
  data?: Partial<SignatureRequestAttributes>;
} = {}) => {
  return SignatureRequest.build({
    status: SignatureRequestStatus.PENDING,
    flowType: SignatureFlowType.PARALLEL,
    expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30), // 30 days
    message: null,
    completedAt: null,
    cancelledAt: null,
    ...data,
  });
};

export const createSignatureRequest = async ({
  data,
}: {
  data?: Partial<SignatureRequestAttributes>;
} = {}): Promise<SignatureRequest> => {
  return await buildSignatureRequest({ data }).save();
};

