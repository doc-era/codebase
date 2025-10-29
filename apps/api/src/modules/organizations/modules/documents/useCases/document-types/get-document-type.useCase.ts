import { Injectable, NotFoundException } from '@nestjs/common';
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
      throw new NotFoundException('Tipo de documento não encontrado');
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
