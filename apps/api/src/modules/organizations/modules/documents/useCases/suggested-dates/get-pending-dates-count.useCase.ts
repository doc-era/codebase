import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import SuggestedDocumentDate from '../../../../../../database/models/suggested-document-date.model';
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
    const { documentId } = params;

    const count = await this.suggestedDateModel.count({
      where: {
        documentId,
        status: SuggestedDateStatus.PENDING,
      },
      transaction,
    });

    return { count };
  }
}
