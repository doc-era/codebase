import { randomUUID } from 'node:crypto';
import { SignatureAccessCode, SignatureAccessCodeAttributes, AccessCodeType } from '../../src/database/models/signature-access-code.model';

export const buildSignatureAccessCode = ({
  data,
}: {
  data?: Partial<SignatureAccessCodeAttributes>;
} = {}) => {
  const codeType = data?.codeType || AccessCodeType.SIGNING;
  const code = Math.floor(100000 + Math.random() * 900000).toString();
  
  return SignatureAccessCode.build({
    accessCode: code,
    codeType,
    expiresAt: new Date(Date.now() + 1000 * 60 * 60), // 1 hour
    usedAt: null,
    sessionToken: null,
    sessionExpiresAt: null,
    sessionUsedAt: null,
    ipAddress: null,
    ...data,
  });
};

export const createSignatureAccessCode = async ({
  data,
}: {
  data?: Partial<SignatureAccessCodeAttributes>;
} = {}): Promise<SignatureAccessCode> => {
  return await buildSignatureAccessCode({ data }).save();
};

