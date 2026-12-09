import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction, WhereOptions } from 'sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import SuggestedDocumentDate from '../../../../../../database/models/suggested-document-date.model';
import { SuggestedDateStatus } from '../../../../../../shared/enums/suggested-date-status.enum';
import User from '../../../../../../database/models/user.model';
import Document from '../../../../../../database/models/document.model';

type Params = {
  documentId: string;
  organizationId: string;
  status?: SuggestedDateStatus;
};

type SuggestedDateResponse = {
  id: string;
  documentId: string;
  suggestedDate: string;
  labelSuggestion: string;
  contextText?: string;
  confidenceScore: number;
  status: SuggestedDateStatus;
  rejectedReason?: string;
  acceptedAt?: Date;
  acceptedBy?: {
    firstName: string;
    lastName: string;
  };
  createdAt: Date;
};

type Response = SuggestedDateResponse[];

@Injectable()
export class ListSuggestedDatesUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(SuggestedDocumentDate)
    private readonly suggestedDateModel: typeof SuggestedDocumentDate,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const { documentId, organizationId, status } = params;

    const where: WhereOptions<SuggestedDocumentDate> = {
      documentId,
    };

    if (status) {
      where.status = status;
    }

    const suggestedDates = await this.suggestedDateModel.findAll({
      where,
      include: [
        // Only when the document belongs to the organization in the URL
        {
          model: Document,
          as: 'document',
          attributes: [],
          where: { organizationId },
          required: true,
          paranoid: false,
        },
        {
          model: User,
          as: 'acceptedBy',
          attributes: ['firstName', 'lastName'],
          required: false,
        },
      ],
      order: [
        ['status', 'ASC'], // pending first
        ['suggested_date', 'ASC'], // earliest dates first
      ],
      transaction,
    });

    return suggestedDates.map((suggestedDate) => ({
      id: suggestedDate.id,
      documentId: suggestedDate.documentId,
      suggestedDate: suggestedDate.suggestedDate,
      labelSuggestion: suggestedDate.labelSuggestion,
      contextText: suggestedDate.contextText,
      confidenceScore: Number(suggestedDate.confidenceScore),
      status: suggestedDate.status,
      rejectedReason: suggestedDate.rejectedReason,
      acceptedAt: suggestedDate.acceptedAt,
      acceptedBy: suggestedDate.acceptedBy
        ? {
            firstName: suggestedDate.acceptedBy.firstName,
            lastName: suggestedDate.acceptedBy.lastName,
          }
        : undefined,
      createdAt: suggestedDate.createdAt,
    }));
  }
}
