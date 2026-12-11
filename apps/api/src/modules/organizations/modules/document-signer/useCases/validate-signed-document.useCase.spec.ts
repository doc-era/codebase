import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { getModelToken } from '@nestjs/sequelize';
import { ValidateSignedDocumentUseCase } from './validate-signed-document.useCase';
import { SignedDocumentVersion } from '../../../../../database/models/signed-document-version.model';
import { SignatureRequest } from '../../../../../database/models/signature-request.model';
import { SignatureRequestSigner } from '../../../../../database/models/signature-request-signer.model';
import { Signature } from '../../../../../database/models/signature.model';
import { Document } from '../../../../../database/models/document.model';
import { Organization } from '../../../../../database/models/organization.model';
import { EmailPasswordSignatureProvider } from '../services/email-password-signature-provider.service';
import { stubI18n } from '../../../../../../tests/fixtures/signing';

describe('ValidateSignedDocumentUseCase', () => {
  let useCase: ValidateSignedDocumentUseCase;
  let signedDocumentVersionModel: typeof SignedDocumentVersion;

  const mockEmailPasswordProvider = {
    getAuthMethodLabel: jest.fn(),
    renderSignatureInfo: jest.fn(),
    getSignatureMetadata: jest.fn(),
  };

  let module: TestingModule;

  // The test DB module initializes the models (the use case includes
  // Document.unscoped()); the lookup itself stays mocked.
  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        ValidateSignedDocumentUseCase,
        {
          provide: EmailPasswordSignatureProvider,
          useValue: mockEmailPasswordProvider,
        },
      ],
    })
      .overrideProvider(getModelToken(SignedDocumentVersion))
      .useValue({ findOne: jest.fn() })
      .compile();

    useCase = module.get<ValidateSignedDocumentUseCase>(
      ValidateSignedDocumentUseCase,
    );
    signedDocumentVersionModel = module.get(
      getModelToken(SignedDocumentVersion),
    );
  });

  afterAll(async () => {
    await module.close();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('execute', () => {
    const visualHash = 'abc123def456';
    const documentHash = 'xyz789uvw012';
    const mockDate = new Date('2024-01-15T10:00:00Z');

    const mockSignedVersion = {
      id: 'signed-version-123',
      visualDocumentHash: visualHash,
      documentHash: documentHash,
      signaturesCount: 2,
      createdAt: mockDate,
      signatureRequest: {
        document: {
          name: 'Contract.pdf',
          organization: {
            name: 'Test Organization',
          },
        },
        signers: [
          {
            name: 'John Doe',
            signature: {
              createdAt: new Date('2024-01-15T09:00:00Z'),
              authenticationMethod: 'email_password',
            },
          },
          {
            name: 'Jane Smith',
            signature: {
              createdAt: new Date('2024-01-15T09:30:00Z'),
              authenticationMethod: 'certificate',
            },
          },
        ],
      },
    };

    it('should validate document successfully by visualDocumentHash', async () => {
      // Arrange
      jest
        .spyOn(signedDocumentVersionModel, 'findOne')
        .mockResolvedValue(mockSignedVersion as any);
      mockEmailPasswordProvider.getAuthMethodLabel
        .mockReturnValueOnce('Email e Senha')
        .mockReturnValueOnce('Certificado Digital');

      // Act
      const result = await useCase.execute({
        visualDocumentHash: visualHash,
      });

      // Assert
      expect(signedDocumentVersionModel.findOne).toHaveBeenCalledWith({
        where: { visualDocumentHash: visualHash },
        subQuery: false,
        include: expect.any(Array),
      });
      expect(result).toEqual({
        documentName: 'Contract.pdf',
        signedDate: mockDate,
        visualDocumentHash: visualHash,
        signatures: [
          {
            signerName: 'John Doe',
            signingDate: new Date('2024-01-15T09:00:00Z'),
            authenticationMethod: 'Email e Senha',
          },
          {
            signerName: 'Jane Smith',
            signingDate: new Date('2024-01-15T09:30:00Z'),
            authenticationMethod: 'Certificado Digital',
          },
        ],
        signaturesCount: 2,
        organizationName: 'Test Organization',
      });
    });

    it('should validate document successfully by file buffer (documentHash)', async () => {
      // Arrange
      const fileBuffer = Buffer.from('signed-pdf-content');
      // The hash of 'signed-pdf-content' in SHA-256
      const calculatedHash =
        '3a21b0ea9907ebc31a84d5f4d0f7e1d6b8c3e0f2a9d8c7b6a5e4f3d2c1b0a9';

      const mockVersionWithHash = {
        ...mockSignedVersion,
        documentHash: calculatedHash,
      };

      jest
        .spyOn(signedDocumentVersionModel, 'findOne')
        .mockResolvedValue(mockVersionWithHash as any);
      mockEmailPasswordProvider.getAuthMethodLabel
        .mockReturnValueOnce('Email e Senha')
        .mockReturnValueOnce('Certificado Digital');

      // Act
      const result = await useCase.execute({ fileBuffer });

      // Assert
      expect(signedDocumentVersionModel.findOne).toHaveBeenCalledWith({
        where: { documentHash: expect.any(String) },
        subQuery: false,
        include: expect.any(Array),
      });
      expect(result.documentName).toBe('Contract.pdf');
      expect(result.signaturesCount).toBe(2);
    });

    it('should throw NotFoundException when document not found by visualDocumentHash', async () => {
      // Arrange
      jest.spyOn(signedDocumentVersionModel, 'findOne').mockResolvedValue(null);

      // Act & Assert
      await expect(
        useCase.execute({ visualDocumentHash: 'invalid-hash' }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.signing.validateDocumentNotFound',
      });
      await expect(
        useCase.execute({ visualDocumentHash: 'invalid-hash' }),
      ).rejects.toThrow(
        'Documento não encontrado. O hash informado não corresponde a nenhum documento assinado em nosso sistema.',
      );
    });

    it('should throw NotFoundException when document not found by file buffer', async () => {
      // Arrange
      const fileBuffer = Buffer.from('invalid-content');
      jest.spyOn(signedDocumentVersionModel, 'findOne').mockResolvedValue(null);

      // Act & Assert
      await expect(useCase.execute({ fileBuffer })).rejects.toMatchObject({
        status: 404,
        code: 'errors.signing.validateDocumentNotFound',
      });
    });

    it('should throw error when neither visualDocumentHash nor fileBuffer is provided', async () => {
      // Act & Assert
      await expect(useCase.execute({})).rejects.toThrow(
        'Either visualDocumentHash or fileBuffer must be provided',
      );
    });

    it('should handle document without organization', async () => {
      // Arrange
      const mockVersionWithoutOrg = {
        ...mockSignedVersion,
        signatureRequest: {
          ...mockSignedVersion.signatureRequest,
          document: {
            name: 'Contract.pdf',
            organization: null,
          },
        },
      };

      jest
        .spyOn(signedDocumentVersionModel, 'findOne')
        .mockResolvedValue(mockVersionWithoutOrg as any);
      mockEmailPasswordProvider.getAuthMethodLabel.mockReturnValue(
        'Email e Senha',
      );

      // Act
      const result = await useCase.execute({
        visualDocumentHash: visualHash,
      });

      // Assert
      expect(result.organizationName).toBeNull();
    });

    it('should map all authentication methods correctly', async () => {
      // Arrange
      const mockVersionWithDifferentAuth = {
        ...mockSignedVersion,
        signatureRequest: {
          ...mockSignedVersion.signatureRequest,
          signers: [
            {
              name: 'User 1',
              signature: {
                createdAt: new Date('2024-01-15T09:00:00Z'),
                authenticationMethod: 'email_password',
              },
            },
            {
              name: 'User 2',
              signature: {
                createdAt: new Date('2024-01-15T09:10:00Z'),
                authenticationMethod: 'certificate',
              },
            },
            {
              name: 'User 3',
              signature: {
                createdAt: new Date('2024-01-15T09:20:00Z'),
                authenticationMethod: 'external_email_code',
              },
            },
            {
              name: 'User 4',
              signature: {
                createdAt: new Date('2024-01-15T09:30:00Z'),
                authenticationMethod: 'portal_session',
              },
            },
          ],
        },
      };

      jest
        .spyOn(signedDocumentVersionModel, 'findOne')
        .mockResolvedValue(mockVersionWithDifferentAuth as any);
      mockEmailPasswordProvider.getAuthMethodLabel
        .mockReturnValueOnce('Email e Senha')
        .mockReturnValueOnce('Certificado Digital')
        .mockReturnValueOnce('Código de Acesso por Email')
        .mockReturnValueOnce('Sessão do portal do cliente');

      // Act
      const result = await useCase.execute({
        visualDocumentHash: visualHash,
      });

      // Assert
      expect(
        mockEmailPasswordProvider.getAuthMethodLabel,
      ).toHaveBeenCalledTimes(4);
      expect(mockEmailPasswordProvider.getAuthMethodLabel).toHaveBeenCalledWith(
        'portal_session',
        undefined,
      );
      expect(mockEmailPasswordProvider.getAuthMethodLabel).toHaveBeenCalledWith(
        'email_password',
        undefined,
      );
      expect(mockEmailPasswordProvider.getAuthMethodLabel).toHaveBeenCalledWith(
        'certificate',
        undefined,
      );
      expect(mockEmailPasswordProvider.getAuthMethodLabel).toHaveBeenCalledWith(
        'external_email_code',
        undefined,
      );
      expect(result.signatures).toHaveLength(4);
      expect(result.signatures[3].authenticationMethod).toBe(
        'Sessão do portal do cliente',
      );
      expect(result.signatures[0].authenticationMethod).toBe('Email e Senha');
      expect(result.signatures[1].authenticationMethod).toBe(
        'Certificado Digital',
      );
      expect(result.signatures[2].authenticationMethod).toBe(
        'Código de Acesso por Email',
      );
    });

    it('should include correct query includes for associations', async () => {
      // Arrange
      jest
        .spyOn(signedDocumentVersionModel, 'findOne')
        .mockResolvedValue(mockSignedVersion as any);
      mockEmailPasswordProvider.getAuthMethodLabel.mockReturnValue(
        'Email e Senha',
      );

      // Act
      await useCase.execute({ visualDocumentHash: visualHash });

      // Assert
      expect(signedDocumentVersionModel.findOne).toHaveBeenCalledWith(
        expect.objectContaining({
          include: [
            expect.objectContaining({
              model: SignatureRequest,
              as: 'signatureRequest',
              required: true,
              include: [
                expect.objectContaining({
                  model: SignatureRequestSigner,
                  as: 'signers',
                  where: { status: 'signed' },
                  required: true,
                  include: [
                    expect.objectContaining({
                      model: Signature,
                      as: 'signature',
                      required: true,
                    }),
                  ],
                }),
                expect.objectContaining({
                  as: 'document',
                  required: true,
                  include: [
                    expect.objectContaining({
                      model: Organization,
                      as: 'organization',
                      attributes: ['name'],
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
      );
      // Unscoped: still found once the document is trashed or purged
      const [[options]] = (signedDocumentVersionModel.findOne as jest.Mock).mock
        .calls;
      const documentModel = options.include[0].include[1].model;
      expect(documentModel.getTableName()).toBe('documents');
      expect(documentModel.prototype).toBeInstanceOf(Document);
      expect(documentModel._scope).toEqual({});
    });

    it('should handle single signature correctly', async () => {
      // Arrange
      const mockSingleSignature = {
        ...mockSignedVersion,
        signaturesCount: 1,
        signatureRequest: {
          ...mockSignedVersion.signatureRequest,
          signers: [
            {
              name: 'Solo Signer',
              signature: {
                createdAt: new Date('2024-01-15T09:00:00Z'),
                authenticationMethod: 'email_password',
              },
            },
          ],
        },
      };

      jest
        .spyOn(signedDocumentVersionModel, 'findOne')
        .mockResolvedValue(mockSingleSignature as any);
      mockEmailPasswordProvider.getAuthMethodLabel.mockReturnValue(
        'Email e Senha',
      );

      // Act
      const result = await useCase.execute({
        visualDocumentHash: visualHash,
      });

      // Assert
      expect(result.signatures).toHaveLength(1);
      expect(result.signaturesCount).toBe(1);
      expect(result.signatures[0].signerName).toBe('Solo Signer');
    });

    it('should handle many signatures correctly', async () => {
      // Arrange
      const mockManySignatures = {
        ...mockSignedVersion,
        signaturesCount: 5,
        signatureRequest: {
          ...mockSignedVersion.signatureRequest,
          signers: Array.from({ length: 5 }, (_, i) => ({
            name: `Signer ${i + 1}`,
            signature: {
              createdAt: new Date(
                `2024-01-15T09:${i.toString().padStart(2, '0')}:00Z`,
              ),
              authenticationMethod: 'email_password',
            },
          })),
        },
      };

      jest
        .spyOn(signedDocumentVersionModel, 'findOne')
        .mockResolvedValue(mockManySignatures as any);
      mockEmailPasswordProvider.getAuthMethodLabel.mockReturnValue(
        'Email e Senha',
      );

      // Act
      const result = await useCase.execute({
        visualDocumentHash: visualHash,
      });

      // Assert
      expect(result.signatures).toHaveLength(5);
      expect(result.signaturesCount).toBe(5);
      expect(
        mockEmailPasswordProvider.getAuthMethodLabel,
      ).toHaveBeenCalledTimes(5);
    });

    it('should use subQuery: false to avoid FROM-clause errors', async () => {
      // Arrange
      jest
        .spyOn(signedDocumentVersionModel, 'findOne')
        .mockResolvedValue(mockSignedVersion as any);
      mockEmailPasswordProvider.getAuthMethodLabel.mockReturnValue(
        'Email e Senha',
      );

      // Act
      await useCase.execute({ visualDocumentHash: visualHash });

      // Assert
      expect(signedDocumentVersionModel.findOne).toHaveBeenCalledWith(
        expect.objectContaining({
          subQuery: false,
        }),
      );
    });
  });

  describe('authentication method label locale', () => {
    const version = {
      createdAt: new Date('2024-01-15T10:00:00Z'),
      visualDocumentHash: 'h',
      signaturesCount: 1,
      signatureRequest: {
        document: { name: 'Contract.pdf', organization: { name: 'Acme' } },
        signers: [
          {
            name: 'John Doe',
            signature: {
              createdAt: new Date('2024-01-15T09:00:00Z'),
              authenticationMethod: 'certificate',
            },
          },
        ],
      },
    };

    const run = async (locale?: 'en' | 'pt-BR') => {
      const model = { findOne: jest.fn().mockResolvedValue(version) };
      const real = new ValidateSignedDocumentUseCase(
        model as any,
        new EmailPasswordSignatureProvider(stubI18n()),
      );
      return real.execute({ visualDocumentHash: 'h', locale });
    };

    it('labels the method in English when the request locale is en', async () => {
      const result = await run('en');
      expect(result.signatures[0].authenticationMethod).toBe(
        'Digital certificate',
      );
    });

    it('labels the method in Portuguese for pt-BR and by default', async () => {
      expect((await run('pt-BR')).signatures[0].authenticationMethod).toBe(
        'Certificado Digital',
      );
      expect((await run()).signatures[0].authenticationMethod).toBe(
        'Certificado Digital',
      );
    });
  });
});
