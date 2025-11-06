export interface SignatureInfo {
  signerName: string;
  signingDate: string;
  authenticationMethod: string;
}

export interface SignedDocumentValidation {
  documentName: string;
  signedDate: string;
  visualDocumentHash: string;
  signatures: SignatureInfo[];
  signaturesCount: number;
  organizationName: string | null;
}



