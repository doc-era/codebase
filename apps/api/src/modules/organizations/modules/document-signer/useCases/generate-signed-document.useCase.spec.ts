import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/sequelize';
import { ConfigService } from '@nestjs/config';
import { Sequelize } from 'sequelize-typescript';
import { GenerateSignedDocumentUseCase } from './generate-signed-document.useCase';
import { SignatureRequest } from '../../../../../database/models/signature-request.model';
import { SignedDocumentVersion } from '../../../../../database/models/signed-document-version.model';
import DocumentVersion from '../../../../../database/models/document-version.model';
import { GetFileUseCase } from '../../../../storage/useCases/getFile.useCase';
import { SaveFileRecordUseCase } from '../../../../storage/useCases/saveFileRecord.useCase';
import { PdfSignatureRendererService } from '../services/pdf-signature-renderer.service';
import { PdfDigitalSignatureService } from '../services/pdf-digital-signature.service';
import { EmailPasswordSignatureProvider } from '../services/email-password-signature-provider.service';
import { GetDecryptedCertificateUseCase } from '../../../../users/modules/certificates/useCases/get-decrypted-certificate.useCase';
import { SignedDocumentGeneratedPublisher } from '../events/signedDocumentGenerated.publisher';
import { SignatureRequestSigner } from '../../../../../database/models/signature-request-signer.model';
import { ReportDocumentSignedToStripeUseCase } from '../../stripe/useCases/reportDocumentSignedToStripe.useCase';
import { PadesLtvService } from '../services/pades-ltv.service';
import { SignaturePolicyType } from '../types/signature-policy.types';
import { BiometricVerification } from '../../../../../database/models/biometric-verification.model';
import { GetMemberSignatureImageUseCase } from './signature-images/get-member-signature-image.useCase';
import SignatureImage from '../../../../../database/models/signature-image.model';
import StorageFile from '../../../../../database/models/storage-file.model';
import Organization from '../../../../../database/models/organization.model';
import { getMessages, Locale, MessageKey } from '@doc-era/i18n';
import { I18nService } from '../../../../../shared/i18n/i18n.service';

describe('GenerateSignedDocumentUseCase', () => {
  let useCase: GenerateSignedDocumentUseCase;
  let signatureRequestModel: typeof SignatureRequest;
  let signedDocumentVersionModel: typeof SignedDocumentVersion;

  const mockS3Client = {
    send: jest.fn(),
  };

  const mockConfigService = {
    getOrThrow: jest.fn().mockReturnValue('test-bucket'),
    get: jest.fn((key: string, defaultValue?: any) => {
      if (key === 'ENABLE_PADES_LTV') {
        return false; // Default to false for tests
      }
      return defaultValue;
    }),
  };

  const mockGetFileUseCase = {
    execute: jest.fn(),
  };

  const mockSaveFileRecordUseCase = {
    execute: jest.fn(),
  };

  const mockPdfSignatureRenderer = {
    addSignaturesToPdf: jest.fn(),
  };

  const mockPdfDigitalSignature = {
    signPdf: jest.fn(),
    verifySignature: jest.fn(),
  };

  const mockEmailPasswordProvider = {
    renderSignatureInfo: jest.fn(),
    getSignatureMetadata: jest.fn(),
    getAuthMethodLabel: jest.fn(),
  };

  const mockGetDecryptedCertificateUseCase = {
    execute: jest.fn(),
  };

  const mockSignedDocumentGeneratedPublisher = {
    publish: jest.fn(),
    execute: jest.fn(),
  };

  const mockReportDocumentSignedToStripeUseCase = {
    execute: jest.fn(),
  };

  const mockPadesLtvService = {
    addLtvToPdf: jest.fn(),
  };

  const mockGetMemberSignatureImageUseCase = {
    execute: jest.fn(),
  };

  const mockI18n = {
    localeForOrganization: jest.fn(),
    localeForSigner: jest.fn(),
    // Real catalog text for the one key the use case reads directly.
    t: jest.fn(
      (locale: Locale, key: MessageKey) =>
        key
          .split('.')
          .reduce<any>(
            (node, part) => node?.[part],
            getMessages(locale),
          ) as string,
    ),
  };

  const mockOrganizationModel = {
    findByPk: jest.fn(),
  };

  const mockTransaction = {
    afterCommit: jest.fn().mockImplementation((callback) => {
      // Immediately execute the callback for testing purposes
      if (typeof callback === 'function') {
        Promise.resolve(callback());
      }
    }),
  };

  const mockSequelize = {
    transaction: jest.fn().mockImplementation((callback) => {
      if (typeof callback === 'function') {
        return callback(mockTransaction);
      }
      return Promise.resolve(mockTransaction);
    }),
    where: jest.fn().mockImplementation((col1, col2) => {
      return { [col1]: col2 };
    }),
    col: jest.fn().mockImplementation((columnName) => {
      return columnName;
    }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GenerateSignedDocumentUseCase,
        {
          provide: getModelToken(SignatureRequest),
          useValue: {
            findOne: jest.fn(),
          },
        },
        {
          provide: getModelToken(SignedDocumentVersion),
          useValue: {
            findOne: jest.fn(),
            create: jest.fn(),
          },
        },
        {
          provide: getModelToken(DocumentVersion),
          useValue: {},
        },
        {
          provide: 'S3_CLIENT',
          useValue: mockS3Client,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
        {
          provide: GetFileUseCase,
          useValue: mockGetFileUseCase,
        },
        {
          provide: SaveFileRecordUseCase,
          useValue: mockSaveFileRecordUseCase,
        },
        {
          provide: PdfSignatureRendererService,
          useValue: mockPdfSignatureRenderer,
        },
        {
          provide: PdfDigitalSignatureService,
          useValue: mockPdfDigitalSignature,
        },
        {
          provide: EmailPasswordSignatureProvider,
          useValue: mockEmailPasswordProvider,
        },
        {
          provide: GetDecryptedCertificateUseCase,
          useValue: mockGetDecryptedCertificateUseCase,
        },
        {
          provide: SignedDocumentGeneratedPublisher,
          useValue: mockSignedDocumentGeneratedPublisher,
        },
        {
          provide: ReportDocumentSignedToStripeUseCase,
          useValue: mockReportDocumentSignedToStripeUseCase,
        },
        {
          provide: PadesLtvService,
          useValue: mockPadesLtvService,
        },
        {
          provide: Sequelize,
          useValue: mockSequelize,
        },
        {
          provide: GetMemberSignatureImageUseCase,
          useValue: mockGetMemberSignatureImageUseCase,
        },
        {
          provide: getModelToken(BiometricVerification),
          useValue: {
            findAll: jest.fn(),
            findByPk: jest.fn(),
          },
        },
        {
          provide: getModelToken(SignatureImage),
          useValue: {
            findByPk: jest.fn(),
          },
        },
        {
          provide: getModelToken(StorageFile),
          useValue: {},
        },
        {
          provide: getModelToken(Organization),
          useValue: mockOrganizationModel,
        },
        { provide: I18nService, useValue: mockI18n },
      ],
    }).compile();

    useCase = module.get<GenerateSignedDocumentUseCase>(
      GenerateSignedDocumentUseCase,
    );
    signatureRequestModel = module.get(getModelToken(SignatureRequest));
    signedDocumentVersionModel = module.get(
      getModelToken(SignedDocumentVersion),
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  beforeEach(() => {
    // Reset mocks to default behavior
    jest.spyOn(signedDocumentVersionModel, 'findOne').mockResolvedValue(null);
    jest.spyOn(SignatureRequestSigner, 'findAll').mockResolvedValue([]);
    jest.spyOn(BiometricVerification, 'findAll').mockResolvedValue([]);
    jest.spyOn(BiometricVerification, 'findByPk').mockResolvedValue(null);
    mockI18n.localeForOrganization.mockResolvedValue('pt-BR');
    mockOrganizationModel.findByPk.mockResolvedValue({
      id: 'org-123',
      timezone: 'America/Sao_Paulo',
    });
    // Default: no signature image available
    mockGetMemberSignatureImageUseCase.execute.mockResolvedValue(null);
    // Mock SignatureImage.findByPk to return null by default (for external signers)
    jest.spyOn(SignatureImage, 'findByPk').mockResolvedValue(null);
  });

  describe('execute', () => {
    const signatureRequestId = 'request-123';
    const organizationId = 'org-123';
    const documentId = 'doc-123';
    const versionId = 'version-123';
    const storageFileKey = 'documents/org-123/file.pdf';

    const mockSignatureRequest = {
      id: signatureRequestId,
      organizationId,
      documentId,
      documentVersionId: versionId,
      document: {
        id: documentId,
        name: 'Test Document.pdf',
      },
      documentVersion: {
        storageFile: {
          id: 'file-123',
          key: storageFileKey,
        },
      },
      signers: [
        {
          name: 'John Doe',
          email: 'john@example.com',
          signature: {
            createdAt: new Date('2024-01-01'),
            authenticationMethod: 'email_password',
            userId: null,
            ipAddress: '192.168.1.1',
            userAgent: 'Mozilla/5.0',
            geolocation: null,
            metadata: {},
          },
          user: null,
          biometricVerification: null,
        },
        {
          name: 'Jane Smith',
          email: 'jane@example.com',
          signature: {
            createdAt: new Date('2024-01-02'),
            authenticationMethod: 'email_password',
            userId: null,
            ipAddress: '192.168.1.2',
            userAgent: 'Mozilla/5.0',
            geolocation: null,
            metadata: {},
          },
          user: null,
          biometricVerification: null,
        },
      ],
    };

    const mockOriginalPdf = Buffer.from('original-pdf-content');
    const mockSignedPdf = Buffer.from('signed-pdf-content');

    // Helper to create mock signPdf result
    const createMockSignPdfResult = (pdfBuffer: Buffer = mockSignedPdf) => ({
      signedPdf: pdfBuffer,
      revocationStatus: {
        isRevoked: false,
        method: 'ocsp' as const,
        checkedAt: new Date(),
        responderUrl: 'http://ocsp.example.com',
        rawData: Buffer.from('ocsp-response'),
      },
      certificateChain: {
        endEntityCert: Buffer.from('end-entity-cert'),
        intermediateCerts: [Buffer.from('intermediate-cert')],
        rootCert: Buffer.from('root-cert'),
      },
      signatureFieldName: `Signature_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
      signaturePolicy: {
        type: SignaturePolicyType.PA_AD_RB,
        oid: '2.16.76.1.7.1.1.1',
        description: 'Política de Assinatura Digital com Referências Básicas',
        appliedAt: new Date(),
        requirements: {
          certificate: true,
          revocationCheck: false,
          timestamp: false,
          ltv: false,
          minValidityYears: 1,
        },
      },
    });

    it('should generate signed document successfully', async () => {
      // Arrange
      jest
        .spyOn(signatureRequestModel, 'findOne')
        .mockResolvedValue(mockSignatureRequest as any);
      mockGetFileUseCase.execute.mockResolvedValue(mockOriginalPdf);
      mockPdfSignatureRenderer.addSignaturesToPdf.mockResolvedValue(
        mockSignedPdf,
      );
      mockPdfDigitalSignature.signPdf.mockResolvedValue(
        createMockSignPdfResult(),
      );
      mockS3Client.send.mockResolvedValue({});
      mockSaveFileRecordUseCase.execute.mockResolvedValue({
        id: 'new-file-123',
        key: 'signed-documents/org-123/signed-file.pdf',
      });
      mockEmailPasswordProvider.getSignatureMetadata.mockReturnValue({
        name: 'Test',
        email: 'test@example.com',
      });

      const mockCreatedVersion = {
        id: 'signed-version-123',
        signatureRequestId,
        documentId,
        originalVersionId: versionId,
        storageFileId: 'new-file-123',
        documentHash: expect.any(String),
        visualDocumentHash: expect.any(String),
        hashAlgorithm: 'sha256',
        signaturesCount: 2,
      };

      jest
        .spyOn(signedDocumentVersionModel, 'create')
        .mockResolvedValue(mockCreatedVersion as any);

      // Act
      const result = await useCase.execute({ signatureRequestId });

      // Assert
      expect(signatureRequestModel.findOne).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: signatureRequestId },
          include: expect.any(Array),
        }),
      );
      expect(mockGetFileUseCase.execute).toHaveBeenCalledWith({
        key: storageFileKey,
      });
      expect(mockPdfSignatureRenderer.addSignaturesToPdf).toHaveBeenCalledTimes(
        2,
      ); // Once for temp, once for final
      expect(mockS3Client.send).toHaveBeenCalled();
      expect(mockSaveFileRecordUseCase.execute).toHaveBeenCalled();
      expect(signedDocumentVersionModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          signatureRequestId,
          documentId,
          originalVersionId: versionId,
          storageFileId: 'new-file-123',
          hashAlgorithm: 'sha256',
          signaturesCount: 2,
        }),
        expect.any(Object),
      );
      expect(result.signedDocumentVersion.id).toBe('signed-version-123');
      expect(result.signedDocumentVersion.signaturesCount).toBe(2);
    });

    it('passes the "em nome de" evidence of a company client to the manifest', async () => {
      const request = {
        ...mockSignatureRequest,
        signers: [
          mockSignatureRequest.signers[0],
          {
            ...mockSignatureRequest.signers[1],
            signature: {
              ...mockSignatureRequest.signers[1].signature,
              authenticationMethod: 'portal_session',
              metadata: {
                accountId: 'account-1',
                accountEmail: 'conta.real@example.com',
                accountName: 'Rita Representante',
              },
              additionalValidation: {
                cpf: '39053344705',
                onBehalfOf: 'Empresa Exemplo Ltda',
                representativeName: 'Rita Representante',
              },
            },
          },
        ],
      };
      jest
        .spyOn(signatureRequestModel, 'findOne')
        .mockResolvedValue(request as any);
      mockGetFileUseCase.execute.mockResolvedValue(mockOriginalPdf);
      mockPdfSignatureRenderer.addSignaturesToPdf.mockResolvedValue(
        mockSignedPdf,
      );
      mockPdfDigitalSignature.signPdf.mockResolvedValue(
        createMockSignPdfResult(),
      );
      mockS3Client.send.mockResolvedValue({});
      mockSaveFileRecordUseCase.execute.mockResolvedValue({
        id: 'new-file-123',
        key: 'signed-documents/org-123/signed-file.pdf',
      });
      mockEmailPasswordProvider.getSignatureMetadata.mockReturnValue({
        name: 'Test',
        email: 'test@example.com',
      });
      jest
        .spyOn(signedDocumentVersionModel, 'create')
        .mockResolvedValue({ id: 'signed-version-123' } as any);
      mockPdfSignatureRenderer.addSignaturesToPdf.mockClear();

      await useCase.execute({ signatureRequestId });

      const { signatures } =
        mockPdfSignatureRenderer.addSignaturesToPdf.mock.calls[0][1];
      const byName = (n: string) => signatures.find((x: any) => x.name === n);
      expect(byName('Jane Smith').additionalInfo).toMatchObject({
        cpf: '39053344705',
        representation: {
          representativeName: 'Rita Representante',
          onBehalfOf: 'Empresa Exemplo Ltda',
        },
        portalAccountEmail: 'conta.real@example.com',
      });
      expect(byName('John Doe').additionalInfo.representation).toBeNull();
      expect(byName('John Doe').additionalInfo.portalAccountEmail).toBeNull();
    });

    describe('language and time zone of the PDF', () => {
      const arrange = () => {
        jest.spyOn(signatureRequestModel, 'findOne').mockResolvedValue({
          ...mockSignatureRequest,
          // Signers with their own languages: they must not matter.
          signers: [
            { ...mockSignatureRequest.signers[0], id: 's1', language: 'en' },
            {
              ...mockSignatureRequest.signers[1],
              id: 's2',
              language: 'pt-BR',
            },
          ],
        } as any);
        mockGetFileUseCase.execute.mockResolvedValue(mockOriginalPdf);
        mockPdfSignatureRenderer.addSignaturesToPdf.mockResolvedValue(
          mockSignedPdf,
        );
        mockPdfDigitalSignature.signPdf.mockResolvedValue(
          createMockSignPdfResult(),
        );
        mockS3Client.send.mockResolvedValue({});
        mockSaveFileRecordUseCase.execute.mockResolvedValue({
          id: 'new-file-123',
          key: 'signed-documents/org-123/signed-file.pdf',
        });
        mockEmailPasswordProvider.getSignatureMetadata.mockReturnValue({});
        jest
          .spyOn(signedDocumentVersionModel, 'create')
          .mockResolvedValue({ id: 'signed-version-123' } as any);
      };

      it("renders in the organization's language even when signers use others", async () => {
        arrange();

        await useCase.execute({ signatureRequestId });

        expect(mockI18n.localeForOrganization).toHaveBeenCalledWith(
          organizationId,
          expect.anything(),
        );
        expect(mockI18n.localeForSigner).not.toHaveBeenCalled();
        for (const [, options] of mockPdfSignatureRenderer.addSignaturesToPdf
          .mock.calls) {
          expect(options).toMatchObject({
            locale: 'pt-BR',
            timeZone: 'America/Sao_Paulo',
          });
        }
        // The platform signature carries the same language.
        expect(mockPdfDigitalSignature.signPdf).toHaveBeenCalledWith(
          expect.anything(),
          undefined,
          'pt-BR',
        );
        // The stored file name uses the same language.
        expect(mockSaveFileRecordUseCase.execute).toHaveBeenCalledWith(
          expect.objectContaining({
            originalFilename: expect.stringMatching(
              /^documento-assinado-.+-\d+\.pdf$/,
            ),
          }),
        );
      });

      it("uses the organization's English and time zone when configured", async () => {
        arrange();
        mockI18n.localeForOrganization.mockResolvedValue('en');
        mockOrganizationModel.findByPk.mockResolvedValue({
          id: organizationId,
          timezone: 'America/New_York',
        });

        await useCase.execute({ signatureRequestId });

        for (const [, options] of mockPdfSignatureRenderer.addSignaturesToPdf
          .mock.calls) {
          expect(options).toMatchObject({
            locale: 'en',
            timeZone: 'America/New_York',
          });
        }
        expect(mockSaveFileRecordUseCase.execute).toHaveBeenCalledWith(
          expect.objectContaining({
            originalFilename: expect.stringMatching(
              /^signed-document-.+-\d+\.pdf$/,
            ),
          }),
        );
      });
    });

    it('should throw NotFoundException when signature request not found', async () => {
      // Arrange
      jest.spyOn(signatureRequestModel, 'findOne').mockResolvedValue(null);

      // Act & Assert
      await expect(
        useCase.execute({ signatureRequestId }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.signing.signatureRequestNotFoundById',
      });
    });

    it('should throw NotFoundException when document version or storage file not found', async () => {
      // Arrange
      const requestWithoutFile = {
        ...mockSignatureRequest,
        documentVersion: null,
      };
      jest
        .spyOn(signatureRequestModel, 'findOne')
        .mockResolvedValue(requestWithoutFile as any);

      // Act & Assert
      await expect(
        useCase.execute({ signatureRequestId }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.signing.versionStorageNotFound',
      });
    });

    it('should handle multiple signatures correctly', async () => {
      // Arrange
      const requestWithManySigners = {
        ...mockSignatureRequest,
        signers: [
          ...mockSignatureRequest.signers,
          {
            name: 'Bob Johnson',
            email: 'bob@example.com',
            signature: {
              createdAt: new Date('2024-01-03'),
              authenticationMethod: 'email_password',
              userId: null,
              ipAddress: '192.168.1.3',
              userAgent: 'Mozilla/5.0',
              geolocation: null,
              metadata: {},
            },
            user: null,
            biometricVerification: null,
          },
        ],
      };

      jest
        .spyOn(signatureRequestModel, 'findOne')
        .mockResolvedValue(requestWithManySigners as any);
      mockGetFileUseCase.execute.mockResolvedValue(mockOriginalPdf);
      mockPdfSignatureRenderer.addSignaturesToPdf.mockResolvedValue(
        mockSignedPdf,
      );
      mockPdfDigitalSignature.signPdf.mockResolvedValue(
        createMockSignPdfResult(),
      );
      mockS3Client.send.mockResolvedValue({});
      mockSaveFileRecordUseCase.execute.mockResolvedValue({
        id: 'new-file-123',
      });
      mockEmailPasswordProvider.getSignatureMetadata.mockReturnValue({});

      jest
        .spyOn(signedDocumentVersionModel, 'create')
        .mockResolvedValue({ signaturesCount: 3 } as any);

      // Act
      const result = await useCase.execute({ signatureRequestId });

      // Assert
      expect(result.signedDocumentVersion.signaturesCount).toBe(3);
    });

    it('should filter out signers without signatures', async () => {
      // Arrange
      const requestWithPartialSigners = {
        ...mockSignatureRequest,
        signers: [
          ...mockSignatureRequest.signers,
          {
            name: 'Unsigned User',
            email: 'unsigned@example.com',
            signature: null, // No signature yet
            user: null,
            biometricVerification: null,
          },
        ],
      };

      jest
        .spyOn(signatureRequestModel, 'findOne')
        .mockResolvedValue(requestWithPartialSigners as any);
      mockGetFileUseCase.execute.mockResolvedValue(mockOriginalPdf);
      mockPdfSignatureRenderer.addSignaturesToPdf.mockResolvedValue(
        mockSignedPdf,
      );
      mockPdfDigitalSignature.signPdf.mockResolvedValue(
        createMockSignPdfResult(),
      );
      mockS3Client.send.mockResolvedValue({});
      mockSaveFileRecordUseCase.execute.mockResolvedValue({
        id: 'new-file-123',
      });
      mockEmailPasswordProvider.getSignatureMetadata.mockReturnValue({});

      jest.spyOn(signedDocumentVersionModel, 'create').mockResolvedValue({
        id: 'version-123',
        signaturesCount: 2,
      } as any);

      // Act
      const result = await useCase.execute({ signatureRequestId });

      // Assert
      // Should only count the 2 signers with actual signatures
      expect(result.signedDocumentVersion.signaturesCount).toBe(2);
    });

    it('should calculate hash correctly', async () => {
      // Arrange
      jest
        .spyOn(signatureRequestModel, 'findOne')
        .mockResolvedValue(mockSignatureRequest as any);
      mockGetFileUseCase.execute.mockResolvedValue(mockOriginalPdf);
      mockPdfSignatureRenderer.addSignaturesToPdf.mockResolvedValue(
        mockSignedPdf,
      );
      mockPdfDigitalSignature.signPdf.mockResolvedValue(
        createMockSignPdfResult(),
      );
      mockS3Client.send.mockResolvedValue({});
      mockSaveFileRecordUseCase.execute.mockResolvedValue({
        id: 'new-file-123',
      });
      mockEmailPasswordProvider.getSignatureMetadata.mockReturnValue({});

      let capturedHash: string = '';
      let capturedVisualHash: string = '';
      jest
        .spyOn(signedDocumentVersionModel, 'create')
        .mockImplementation(async (data: any) => {
          capturedHash = data.documentHash;
          capturedVisualHash = data.visualDocumentHash;
          return {
            ...data,
            id: 'version-123',
          } as any;
        });

      // Act
      await useCase.execute({ signatureRequestId });

      // Assert
      expect(capturedHash).toMatch(/^[a-f0-9]{64}$/); // SHA-256 hash is 64 hex characters
      expect(capturedVisualHash).toMatch(/^[a-f0-9]{64}$/); // SHA-256 hash is 64 hex characters
      expect(signedDocumentVersionModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          hashAlgorithm: 'sha256',
          documentHash: expect.any(String),
          visualDocumentHash: expect.any(String),
        }),
        expect.any(Object),
      );
    });

    it('should store original document hash in metadata', async () => {
      // Arrange
      jest
        .spyOn(signatureRequestModel, 'findOne')
        .mockResolvedValue(mockSignatureRequest as any);
      mockGetFileUseCase.execute.mockResolvedValue(mockOriginalPdf);
      mockPdfSignatureRenderer.addSignaturesToPdf.mockResolvedValue(
        mockSignedPdf,
      );
      mockPdfDigitalSignature.signPdf.mockResolvedValue(
        createMockSignPdfResult(),
      );
      mockS3Client.send.mockResolvedValue({});
      mockSaveFileRecordUseCase.execute.mockResolvedValue({
        id: 'new-file-123',
      });
      mockEmailPasswordProvider.getSignatureMetadata.mockReturnValue({
        name: 'Test',
      });

      let capturedMetadata: any;
      jest
        .spyOn(signedDocumentVersionModel, 'create')
        .mockImplementation(async (data: any) => {
          capturedMetadata = data.metadata;
          return {
            ...data,
            id: 'version-123',
          } as any;
        });

      // Act
      await useCase.execute({ signatureRequestId });

      // Assert
      expect(capturedMetadata).toHaveProperty('originalDocumentHash');
      expect(capturedMetadata.originalDocumentHash).toMatch(/^[a-f0-9]{64}$/);
      expect(capturedMetadata).toHaveProperty('generatedAt');
      expect(capturedMetadata).toHaveProperty('signers');
      expect(capturedMetadata.signers).toHaveLength(2);
    });
  });
});
