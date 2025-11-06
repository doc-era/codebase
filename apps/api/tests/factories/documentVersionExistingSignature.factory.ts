import DocumentVersionExistingSignature, {
  DocumentVersionExistingSignatureAttributes,
} from '../../src/database/models/document-version-existing-signature.model';
import { randomUUID } from 'node:crypto';

export const buildDocumentVersionExistingSignature = ({
  data,
}: {
  data?: Partial<DocumentVersionExistingSignatureAttributes>;
}) => {
  return DocumentVersionExistingSignature.build({
    id: data?.id || randomUUID(),
    documentVersionId: data?.documentVersionId,
    signerName: data && 'signerName' in data ? data.signerName : 'John Doe',
    signerOrganization:
      data && 'signerOrganization' in data
        ? data.signerOrganization
        : 'Test Organization',
    signingTime: data && 'signingTime' in data ? data.signingTime : new Date(),
    certificateIssuer:
      data && 'certificateIssuer' in data
        ? data.certificateIssuer
        : 'Test Certificate Authority',
    certificateSerialNumber:
      data && 'certificateSerialNumber' in data
        ? data.certificateSerialNumber
        : '123456789',
    certificateValidFrom:
      data && 'certificateValidFrom' in data
        ? data.certificateValidFrom
        : new Date(),
    certificateValidTo:
      data && 'certificateValidTo' in data
        ? data.certificateValidTo
        : new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
    signatureReason:
      data && 'signatureReason' in data ? data.signatureReason : null,
    signatureLocation:
      data && 'signatureLocation' in data ? data.signatureLocation : null,
    signatureContactInfo:
      data && 'signatureContactInfo' in data ? data.signatureContactInfo : null,
    signatureFieldName:
      data && 'signatureFieldName' in data
        ? data.signatureFieldName
        : 'Signature1',
    metadata: data && 'metadata' in data ? data.metadata : null,
    extractionError:
      data && 'extractionError' in data ? data.extractionError : null,
    createdAt: data && 'createdAt' in data ? data.createdAt : new Date(),
  });
};

export const createDocumentVersionExistingSignature = async ({
  data,
}: {
  data?: Partial<DocumentVersionExistingSignatureAttributes>;
}): Promise<DocumentVersionExistingSignature> => {
  return await buildDocumentVersionExistingSignature({ data }).save();
};
