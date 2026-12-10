import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../../shared/useCases/use_case.interface';
import Customer from '../../../../../../../database/models/customer.model';
import CustomerDocument from '../../../../../../../database/models/customer-document.model';
import CustomerDocumentRequest, {
  CustomerDocumentRequestStatus,
} from '../../../../../../../database/models/customer-document-request.model';
import CustomerDocumentRequestFile from '../../../../../../../database/models/customer-document-request-file.model';
import CustomerServiceFlow from '../../../../../../../database/models/customer-service-flow.model';
import Document from '../../../../../../../database/models/document.model';
import DocumentFolder from '../../../../../../../database/models/document-folder.model';
import { AuditService } from '../../../../../../audit/audit.service';
import { AuditAction } from '../../../../../../../database/enums/audit-action.enum';
import { AuditResourceType } from '../../../../../../../database/enums/audit-resource-type.enum';
import { GetCurrentMemberUseCase } from '../../get-current-member.useCase';
import {
  assertStatus,
  DocumentRequestResponse,
  findCustomerOrFail,
  lockRequestOrFail,
  serializeRequests,
  unlinkRequestFilesFromServiceSteps,
} from './document-request.shared';

type Params = {
  organizationId: string;
  customerId: string;
  requestId: string;
  userId: string;
};

@Injectable()
export class CancelDocumentRequestUseCase
  implements IUseCase<Params, DocumentRequestResponse>
{
  constructor(
    @InjectModel(Customer)
    private readonly customerModel: typeof Customer,
    @InjectModel(CustomerDocumentRequest)
    private readonly requestModel: typeof CustomerDocumentRequest,
    @InjectModel(CustomerDocumentRequestFile)
    private readonly fileModel: typeof CustomerDocumentRequestFile,
    @InjectModel(DocumentFolder)
    private readonly folderModel: typeof DocumentFolder,
    @InjectModel(CustomerServiceFlow)
    private readonly flowModel: typeof CustomerServiceFlow,
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(CustomerDocument)
    private readonly customerDocumentModel: typeof CustomerDocument,
    private readonly sequelize: Sequelize,
    private readonly auditService: AuditService,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
  ) {}

  public async execute(params: Params): Promise<DocumentRequestResponse> {
    const { organizationId, customerId, requestId, userId } = params;
    return this.sequelize.transaction(async (transaction) => {
      const memberId = await this.getCurrentMemberUseCase.execute(
        { userId, organizationId },
        transaction,
      );
      await findCustomerOrFail(
        this.customerModel,
        organizationId,
        customerId,
        transaction,
      );
      const request = await lockRequestOrFail(
        this.requestModel,
        params,
        transaction,
      );
      assertStatus(request, CustomerDocumentRequestStatus.PENDING);

      await request.update(
        {
          status: CustomerDocumentRequestStatus.CANCELLED,
        },
        { transaction },
      );
      // Files from an earlier, rejected submission no longer satisfy the
      // serviço step (rejections before this was done may have left links).
      await unlinkRequestFilesFromServiceSteps(
        this.fileModel,
        customerId,
        requestId,
        transaction,
      );

      await this.auditService.log(
        {
          organizationId,
          userId,
          memberId,
          action: AuditAction.CANCEL,
          resourceType: AuditResourceType.CUSTOMER,
          resourceId: customerId,
          metadata: {
            details: {
              documentRequest: 'cancelled',
              requestId,
              title: request.title,
            },
          },
        },
        transaction,
      );

      const [response] = await serializeRequests(
        {
          folderModel: this.folderModel,
          flowModel: this.flowModel,
          fileModel: this.fileModel,
          documentModel: this.documentModel,
          customerDocumentModel: this.customerDocumentModel,
        },
        customerId,
        [request],
        transaction,
      );
      return response;
    });
  }
}
