import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import { DocumentVersionExistingSignature } from '../../../../../../database/models/document-version-existing-signature.model';
import DocumentVersion from '../../../../../../database/models/document-version.model';
import Document from '../../../../../../database/models/document.model';
import { NotFoundException } from '@nestjs/common';

type Params = {
  documentVersionId: string;
  organizationId: string;
  documentId: string;
};

type SignatureData = {
  id: string;
  signerName: string | null;
  signerOrganization: string | null;
  signingTime: Date | null;
  certificateIssuer: string | null;
  certificateSerialNumber: string | null;
  certificateValidFrom: Date | null;
  certificateValidTo: Date | null;
  signatureReason: string | null;
  signatureLocation: string | null;
  signatureContactInfo: string | null;
  signatureFieldName: string | null;
  metadata: Record<string, any> | null;
  extractionError: string | null;
  createdAt: Date;
};

type Response = {
  signatures: SignatureData[];
};

/**
 * Use case for listing existing signatures from a document version
 * Validates document access and returns all signatures found in the PDF
 */
@Injectable()
export class ListVersionSignaturesUseCase
  implements IUseCase<Params, Response>
{
  private readonly logger = new Logger(ListVersionSignaturesUseCase.name);

  constructor(
    @InjectModel(DocumentVersionExistingSignature)
    private readonly signatureModel: typeof DocumentVersionExistingSignature,
    @InjectModel(DocumentVersion)
    private readonly versionModel: typeof DocumentVersion,
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
  ) {}

  public async execute(params: Params): Promise<Response> {
    const { documentVersionId, organizationId, documentId } = params;

    this.logger.debug(
      `Listing signatures for document version ${documentVersionId}`,
    );

    // Validate document exists and belongs to organization
    const document = await this.documentModel.findOne({
      where: {
        id: documentId,
        organizationId,
      },
    });

    if (!document) {
      throw new NotFoundException('Documento não encontrado');
    }

    // Validate version exists and belongs to document
    const version = await this.versionModel.findOne({
      where: {
        id: documentVersionId,
        documentId,
      },
    });

    if (!version) {
      throw new NotFoundException('Versão do documento não encontrada');
    }

    // Fetch all signatures for this version, ordered by signing time
    const signatures = await this.signatureModel.findAll({
      where: {
        documentVersionId,
      },
      order: [
        ['signing_time', 'DESC NULLS LAST'],
        ['created_at', 'DESC'],
      ],
    });

    this.logger.debug(
      `Found ${signatures.length} signature(s) for version ${documentVersionId}`,
    );

    return {
      signatures: signatures.map((sig) => ({
        id: sig.id,
        signerName: sig.signerName,
        signerOrganization: sig.signerOrganization,
        signingTime: sig.signingTime,
        certificateIssuer: sig.certificateIssuer,
        certificateSerialNumber: sig.certificateSerialNumber,
        certificateValidFrom: sig.certificateValidFrom,
        certificateValidTo: sig.certificateValidTo,
        signatureReason: sig.signatureReason,
        signatureLocation: sig.signatureLocation,
        signatureContactInfo: sig.signatureContactInfo,
        signatureFieldName: sig.signatureFieldName,
        metadata: sig.metadata,
        extractionError: sig.extractionError,
        createdAt: sig.createdAt,
      })),
    };
  }
}
