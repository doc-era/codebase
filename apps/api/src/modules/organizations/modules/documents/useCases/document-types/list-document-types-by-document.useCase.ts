import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import { DocumentType } from '../../../../../../database/models/document-type.model';
import { DocumentDocumentType } from '../../../../../../database/models/document-document-type.model';
import Document from '../../../../../../database/models/document.model';
import { OrganizationMember } from '../../../../../../database/models/organization-member.model';
import { User } from '../../../../../../database/models/user.model';

type Params = {
  organizationId: string;
  documentId: string;
};

type Response = {
  documentTypes: Array<{
    id: string;
    documentId: string;
    documentTypeId: string;
    assignedAt: Date;
    assignedByMember: {
      id: string;
      name: string;
    };
    documentType: {
      id: string;
      name: string;
    };
  }>;
};

@Injectable()
export class ListDocumentTypesByDocumentUseCase
  implements IUseCase<Params, Response>
{
  constructor(
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(DocumentDocumentType)
    private readonly documentDocumentTypeModel: typeof DocumentDocumentType,
  ) {}

  public async execute(params: Params): Promise<Response> {
    const { organizationId, documentId } = params;

    // Validate document exists and belongs to organization
    const document = await this.documentModel.findOne({
      where: {
        id: documentId,
        organizationId,
      },
    });

    if (!document) {
      throw new AppException(HttpStatus.NOT_FOUND, 'errors.documents.notFound');
    }

    // Get all document types assigned to this document
    const assignments = await this.documentDocumentTypeModel.findAll({
      where: {
        documentId,
      },
      include: [
        {
          model: DocumentType,
          as: 'documentType',
          attributes: ['id', 'name'],
        },
        {
          model: OrganizationMember,
          as: 'assignedByMember',
          attributes: ['id'],
          include: [
            {
              model: User,
              as: 'user',
              attributes: ['firstName', 'lastName'],
            },
          ],
        },
      ],
      order: [['assignedAt', 'DESC']],
    });

    return {
      documentTypes: assignments.map((assignment) => ({
        id: assignment.id,
        documentId: assignment.documentId,
        documentTypeId: assignment.documentTypeId,
        assignedAt: assignment.assignedAt,
        assignedByMember: {
          id: assignment.assignedByMember.id,
          name: `${assignment.assignedByMember.user.firstName} ${assignment.assignedByMember.user.lastName}`,
        },
        documentType: {
          id: assignment.documentType.id,
          name: assignment.documentType.name,
        },
      })),
    };
  }
}
