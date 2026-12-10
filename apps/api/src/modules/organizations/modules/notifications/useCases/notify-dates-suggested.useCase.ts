import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import Document from '../../../../../database/models/document.model';
import { CreateNotificationUseCase } from './create-notification.useCase';
import { NotificationType } from '../../../../../database/enums/notification-type.enum';
import { NotificationSeverity } from '../../../../../database/enums/notification-severity.enum';
import OrganizationMember from '../../../../../database/models/organization-member.model';

type Params = {
  organizationId: string;
  documentId: string;
  documentVersionId: string;
  datesCount: number;
};

type Response = {
  /** Null when skipped: a client created the document through the portal. */
  notificationId: string | null;
};

@Injectable()
export class NotifyDatesSuggestedUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(NotifyDatesSuggestedUseCase.name);

  constructor(
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(OrganizationMember)
    private readonly memberModel: typeof OrganizationMember,
    private readonly createNotificationUseCase: CreateNotificationUseCase,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const { organizationId, documentId, documentVersionId, datesCount } =
      params;

    // Find the document
    const document = await this.documentModel.findOne({
      where: { id: documentId, organizationId },
      attributes: ['id', 'name', 'createdByUserId'],
      transaction,
    });

    if (!document) {
      throw new NotFoundException(`Document ${documentId} not found`);
    }

    // A client sent it through the portal: there is no member creator to
    // notify (the document request flow notifies the members).
    if (!document.createdByUserId) {
      return { notificationId: null };
    }

    // Find the member who created the document
    const creatorMember = await this.memberModel.findOne({
      where: {
        userId: document.createdByUserId,
        organizationId,
      },
      transaction,
    });

    if (!creatorMember) {
      this.logger.warn(
        `Creator member not found for document ${documentId} in organization ${organizationId}`,
      );
      throw new NotFoundException(
        'Document creator is not a member of this organization',
      );
    }

    // Create notification
    const notification = await this.createNotificationUseCase.execute(
      {
        organizationId,
        type: NotificationType.DOCUMENT_DATES_SUGGESTED,
        severity: NotificationSeverity.INFO,
        title: `${datesCount} data${datesCount > 1 ? 's' : ''} encontrada${datesCount > 1 ? 's' : ''} no documento`,
        description: `Encontramos ${datesCount} data${datesCount > 1 ? 's importantes' : ' importante'} no documento "${document.name}". Revise e aceite as sugestões para criar lembretes.`,
        metadata: {
          documentId,
          documentVersionId,
          datesCount,
        },
        targetMemberId: creatorMember.id,
        isSystem: true,
        shouldSendEmail: false,
        priority: 5,
      },
      transaction,
    );

    return {
      notificationId: notification.id,
    };
  }
}
