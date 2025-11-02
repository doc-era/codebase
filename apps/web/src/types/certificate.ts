export enum CertificateType {
  A1 = "A1",
  A3 = "A3",
  UNKNOWN = "UNKNOWN",
}

export interface UserCertificate {
  id: string;
  name: string;
  certificateType: CertificateType;
  subjectName: string;
  issuerName: string;
  validFrom: string;
  validUntil: string;
  isValid: boolean;
  serialNumber: string;
  metadata: Record<string, string>;
  createdAt: string;
}

export interface UploadCertificateData {
  certificateFile: string; // base64
  password: string;
  name: string;
}
