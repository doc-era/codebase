import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import DocumentDateNotification from '../../../../../../database/models/document-date-notification.model';
import DocumentDate from '../../../../../../database/models/document-date.model';
import Document from '../../../../../../database/models/document.model';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import { Sequelize } from 'sequelize-typescript';

type Params = {
  organizationId: string;
  documentId: string;
  dateId: string;
  notificationValue: number;
  notificationUnit: 'hours' | 'days' | 'months';
  createdByUserId: string;
};

type Response = {
  id: string;
  documentDateId: string;
  notificationValue: number;
  notificationUnit: 'hours' | 'days' | 'months';
  createdAt: string;
};

@Injectable()
export class CreateDateNotificationUseCase
  implements IUseCase<Params, Response>
{
  constructor(
    private readonly sequelize: Sequelize,
    @InjectModel(DocumentDateNotification)
    private readonly notificationModel: typeof DocumentDateNotification,
    @InjectModel(DocumentDate)
    private readonly documentDateModel: typeof DocumentDate,
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    if (!transaction) {
      return this.sequelize.transaction(async (transaction) => {
        return this.execute(params, transaction);
      });
    }

    const {
      organizationId,
      documentId,
      dateId,
      notificationValue,
      notificationUnit,
      createdByUserId,
    } = params;

    // Validate document exists and belongs to organization
    const document = await this.documentModel.findOne({
      where: { id: documentId, organizationId },
      transaction,
    });

    if (!document) {
      throw new AppException(HttpStatus.NOT_FOUND, 'errors.documents.notFound');
    }

    // Validate document date exists and belongs to document
    const documentDate = await this.documentDateModel.findOne({
      where: { id: dateId, documentId },
      transaction,
    });

    if (!documentDate) {
      throw new AppException(HttpStatus.NOT_FOUND, 'errors.dates.notFound');
    }

    // Create notification
    const notification = await this.notificationModel.create(
      {
        documentDateId: dateId,
        notificationValue,
        notificationUnit,
        createdByUserId,
      },
      { transaction },
    );

    return {
      id: notification.id,
      documentDateId: notification.documentDateId,
      notificationValue: notification.notificationValue,
      notificationUnit: notification.notificationUnit,
      createdAt: notification.createdAt.toISOString(),
    };
  }
}
