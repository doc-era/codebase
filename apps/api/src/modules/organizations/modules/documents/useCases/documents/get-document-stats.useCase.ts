import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import Document from '../../../../../../database/models/document.model';
import DocumentVersion from '../../../../../../database/models/document-version.model';
import StorageFile from '../../../../../../database/models/storage-file.model';

type Params = {
  documentId: string;
  organizationId: string;
};

type Response = {
  versionsCount: number;
  totalSizeBytes: number;
};

@Injectable()
export class GetDocumentStatsUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
  ) {}

  public async execute(params: Params): Promise<Response> {
    const { documentId, organizationId } = params;

    // Validate document exists
    const document = await this.documentModel.findOne({
      where: { id: documentId, organizationId },
      include: [
        {
          model: DocumentVersion,
          as: 'versions',
          include: [
            {
              model: StorageFile,
              as: 'storageFile',
            },
          ],
        },
      ],
    });

    if (!document) {
      throw new AppException(HttpStatus.NOT_FOUND, 'errors.documents.notFound');
    }

    const versionsCount = document.versions.length;
    const totalSizeBytes = document.versions.reduce((total, version) => {
      return total + (version.storageFile?.size || 0);
    }, 0);

    return {
      versionsCount,
      totalSizeBytes,
    };
  }
}
