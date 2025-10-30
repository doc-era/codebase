import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import { DocumentType } from '../../../../../../database/models/document-type.model';

type Params = {
  organizationId: string;
  search?: string;
  page?: number;
  limit?: number;
};

type Response = {
  documentTypes: Array<{
    id: string;
    organizationId: string;
    name: string;
    createdAt: Date;
    updatedAt: Date;
  }>;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

@Injectable()
export class ListDocumentTypesUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(DocumentType)
    private readonly documentTypeModel: typeof DocumentType,
  ) {}

  public async execute(params: Params): Promise<Response> {
    const { organizationId, search, page = 1, limit = 10 } = params;

    const offset = (page - 1) * limit;

    const whereClause: any = {
      organizationId,
    };

    if (search && search.trim().length > 0) {
      whereClause.name = {
        [Op.iLike]: `%${search.trim()}%`,
      };
    }

    const { rows: documentTypes, count: total } =
      await this.documentTypeModel.findAndCountAll({
        where: whereClause,
        order: [['name', 'ASC']],
        limit,
        offset,
      });

    const totalPages = Math.ceil(total / limit);

    return {
      documentTypes: documentTypes.map((type) => ({
        id: type.id,
        organizationId: type.organizationId,
        name: type.name,
        createdAt: type.createdAt,
        updatedAt: type.updatedAt,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    };
  }
}
