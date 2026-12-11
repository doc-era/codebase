import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import DocumentDate from '../../../../../../database/models/document-date.model';
import Document from '../../../../../../database/models/document.model';
import User from '../../../../../../database/models/user.model';
import { CreateDateNotificationUseCase } from '../date-notifications/create-date-notification.useCase';

type Params = {
  organizationId: string;
  documentId: string;
  label: string;
  date: string;
  createdByUserId: string;
};

type Response = {
  id: string;
  documentId: string;
  label: string;
  date: string;
  createdBy: {
    id: string;
    firstName: string;
    lastName: string;
  };
  createdAt: string;
};

@Injectable()
export class CreateDocumentDateUseCase implements IUseCase<Params, Response> {
  constructor(
    private readonly sequelize: Sequelize,
    @InjectModel(DocumentDate)
    private readonly documentDateModel: typeof DocumentDate,
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    private readonly createDateNotificationUseCase: CreateDateNotificationUseCase,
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

    const { organizationId, documentId, label, date, createdByUserId } = params;

    // Validate document exists and belongs to organization
    const document = await this.documentModel.findOne({
      where: { id: documentId, organizationId },
      transaction,
    });

    if (!document) {
      throw new AppException(HttpStatus.NOT_FOUND, 'errors.documents.notFound');
    }

    // Create document date
    // DATEONLY expects string in YYYY-MM-DD format to avoid timezone issues
    const documentDate = await this.documentDateModel.create(
      {
        documentId,
        label,
        date: date as any,
        createdByUserId,
      },
      { transaction },
    );

    // Load the created by user for response
    await documentDate.reload({
      include: [
        {
          model: User,
          as: 'createdBy',
          attributes: ['id', 'firstName', 'lastName'],
        },
      ],
      transaction,
    });

    // Create default notification: 1 day before
    try {
      await this.createDateNotificationUseCase.execute(
        {
          organizationId,
          documentId,
          dateId: documentDate.id,
          notificationValue: 1,
          notificationUnit: 'days',
          createdByUserId,
        },
        transaction,
      );
    } catch (error) {
      // Log error but don't fail the date creation
      console.error('Error creating default notification:', error);
    }

    return {
      id: documentDate.id,
      documentId: documentDate.documentId,
      label: documentDate.label,
      date: documentDate.date as unknown as string,
      createdBy: {
        id: documentDate.createdBy.id,
        firstName: documentDate.createdBy.firstName,
        lastName: documentDate.createdBy.lastName,
      },
      createdAt: documentDate.createdAt.toISOString(),
    };
  }
}
