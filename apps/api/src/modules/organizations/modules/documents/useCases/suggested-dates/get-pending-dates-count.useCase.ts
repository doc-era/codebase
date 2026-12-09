import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import SuggestedDocumentDate from '../../../../../../database/models/suggested-document-date.model';
import Document from '../../../../../../database/models/document.model';
import { SuggestedDateStatus } from '../../../../../../shared/enums/suggested-date-status.enum';

type Params = {
  documentId: string;
  organizationId: string;
};

type Response = {
  count: number;
};

@Injectable()
export class GetPendingDatesCountUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(SuggestedDocumentDate)
    private readonly suggestedDateModel: typeof SuggestedDocumentDate,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const { documentId, organizationId } = params;

    const count = await this.suggestedDateModel.count({
      where: {
        documentId,
        status: SuggestedDateStatus.PENDING,
      },
      // Only when the document belongs to the organization in the URL
      include: [
        {
          model: Document,
          as: 'document',
          attributes: [],
          where: { organizationId },
          required: true,
          paranoid: false,
        },
      ],
      transaction,
    });

    return { count };
  }
}
