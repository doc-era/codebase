import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import SuggestedDocumentDate from '../../../../../../database/models/suggested-document-date.model';
import { SuggestedDateStatus } from '../../../../../../shared/enums/suggested-date-status.enum';

type Params = {
  suggestedDateId: string;
  organizationId: string;
  reason?: string;
};

type Response = {
  suggestedDateId: string;
  status: SuggestedDateStatus;
};

@Injectable()
export class RejectSuggestedDateUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(SuggestedDocumentDate)
    private readonly suggestedDateModel: typeof SuggestedDocumentDate,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const { suggestedDateId, reason } = params;

    // Find the suggested date
    const suggestedDate = await this.suggestedDateModel.findByPk(
      suggestedDateId,
      { transaction },
    );

    if (!suggestedDate) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.dates.suggestedNotFound',
        { id: suggestedDateId },
      );
    }

    // Check if already accepted or rejected
    if (suggestedDate.status !== SuggestedDateStatus.PENDING) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.dates.suggestedAlreadyHandled',
        { status: suggestedDate.status },
      );
    }

    // Update status to rejected
    await suggestedDate.update(
      {
        status: SuggestedDateStatus.REJECTED,
        rejectedReason: reason,
      },
      { transaction },
    );

    return {
      suggestedDateId: suggestedDate.id,
      status: SuggestedDateStatus.REJECTED,
    };
  }
}
