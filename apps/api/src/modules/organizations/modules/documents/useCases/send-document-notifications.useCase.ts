import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import Document from '../../../../../database/models/document.model';
import { GetMembersWithDocumentAccessUseCase } from './get-members-with-document-access.useCase';
import { NotifyDocumentUploadedUseCase } from '../../notifications/useCases/notify-document-uploaded.useCase';

type Params = {
  documentId: string;
  organizationId: string;
  createdByMemberId?: string;
};

type Response = {
  notificationsSent: number;
  notificationsFailed: number;
  totalMembersWithAccess: number;
};

@Injectable()
export class SendDocumentNotificationsUseCase
  implements IUseCase<Params, Response>
{
  private readonly logger = new Logger(SendDocumentNotificationsUseCase.name);

  constructor(
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    private readonly sequelize: Sequelize,
    private readonly getMembersWithDocumentAccessUseCase: GetMembersWithDocumentAccessUseCase,
    private readonly notifyDocumentUploadedUseCase: NotifyDocumentUploadedUseCase,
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

    const { documentId, organizationId, createdByMemberId } = params;

    // Get document details
    const document = await this.documentModel.findOne({
      where: {
        id: documentId,
        organizationId,
      },
      transaction,
    });

    if (!document) {
      throw new NotFoundException('Documento não encontrado');
    }

    // Get all members with access to the document (excluding creator)
    const accessResult = await this.getMembersWithDocumentAccessUseCase.execute(
      {
        documentId,
        organizationId,
        excludeMemberId: createdByMemberId,
      },
      transaction,
    );

    this.logger.debug(
      `Found ${accessResult.membersWithAccess} members with access to document ${documentId}`,
    );

    let notificationsSent = 0;
    let notificationsFailed = 0;

    // Send notification to each member with access
    for (const memberId of accessResult.memberIds) {
      try {
        await this.notifyDocumentUploadedUseCase.execute(
          {
            organizationId,
            documentId: document.id,
            documentName: document.name,
            targetMemberId: memberId,
            uploadedByMemberId: createdByMemberId,
          },
          transaction,
        );
        notificationsSent++;
      } catch (error) {
        this.logger.error(
          `Failed to send notification to member ${memberId}: ${error.message}`,
        );
        notificationsFailed++;
        // Continue with other members
      }
    }

    this.logger.debug(
      `Sent ${notificationsSent} notifications for document ${documentId} (${notificationsFailed} failed)`,
    );

    return {
      notificationsSent,
      notificationsFailed,
      totalMembersWithAccess: accessResult.membersWithAccess,
    };
  }
}
