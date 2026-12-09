import { Injectable } from '@nestjs/common';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { CreateNotificationUseCase } from './create-notification.useCase';
import { NotificationType } from '../../../../../database/enums/notification-type.enum';
import { NotificationSeverity } from '../../../../../database/enums/notification-severity.enum';

type Params = {
  organizationId: string;
  documentId: string;
  documentName: string;
  targetMemberId: string;
  uploadedByMemberId?: string;
};

type Response = {
  id: string;
  targetMemberId: string;
};

@Injectable()
export class NotifyDocumentUploadedUseCase
  implements IUseCase<Params, Response>
{
  constructor(
    private readonly createNotificationUseCase: CreateNotificationUseCase,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const {
      organizationId,
      documentId,
      documentName,
      targetMemberId,
      uploadedByMemberId,
    } = params;

    const notification = await this.createNotificationUseCase.execute(
      {
        organizationId,
        type: NotificationType.DOCUMENT_UPLOADED,
        severity: NotificationSeverity.INFO,
        title: 'Novo documento disponível',
        description: `O documento "${documentName}" foi adicionado e está disponível para você.`,
        metadata: {
          documentId,
          documentName,
          uploadedByMemberId,
        },
        shouldSendEmail: false,
        priority: 0,
        targetMemberId,
        sentByMemberId: uploadedByMemberId,
        isSystem: false,
        dedupKey: `document_uploaded:${documentId}:${targetMemberId}`,
      },
      transaction,
    );

    return {
      id: notification.id,
      targetMemberId: notification.targetMemberId,
    };
  }
}
