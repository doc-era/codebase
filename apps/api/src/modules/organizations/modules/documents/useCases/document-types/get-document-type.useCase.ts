import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import { DocumentType } from '../../../../../../database/models/document-type.model';

type Params = {
  id: string;
  organizationId: string;
};

type Response = {
  id: string;
  organizationId: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
};

@Injectable()
export class GetDocumentTypeUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(DocumentType)
    private readonly documentTypeModel: typeof DocumentType,
  ) {}

  public async execute(params: Params): Promise<Response> {
    const { id, organizationId } = params;

    const documentType = await this.documentTypeModel.findOne({
      where: {
        id,
        organizationId,
      },
    });

    if (!documentType) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.documentTypes.notFound',
      );
    }

    return {
      id: documentType.id,
      organizationId: documentType.organizationId,
      name: documentType.name,
      createdAt: documentType.createdAt,
      updatedAt: documentType.updatedAt,
    };
  }
}
