import { Injectable } from '@nestjs/common';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import { AuditAction } from '../../../database/enums/audit-action.enum';
import { AuditResourceType } from '../../../database/enums/audit-resource-type.enum';
import { AuditService } from '../../audit/audit.service';
import { DeclineSignatureUseCase } from '../../organizations/modules/document-signer/useCases/decline-signature.useCase';
import type { PortalSession } from '../auth/portal-jwt.strategy';
import { findPortalSignerOrFail } from './portal-signer-access';

type Params = { session: PortalSession; signerId: string; reason: string };
type Response = Awaited<ReturnType<DeclineSignatureUseCase['execute']>>;

/**
 * The client declines a signature of theirs. The signer is resolved from the
 * session (customer + organization), never from the request body; the rules
 * (already signed/declined, completed/cancelled request) are the existing
 * DeclineSignatureUseCase's.
 */
@Injectable()
export class DeclinePortalSignatureUseCase
  implements IUseCase<Params, Response>
{
  constructor(
    private readonly declineSignatureUseCase: DeclineSignatureUseCase,
    private readonly auditService: AuditService,
    private readonly sequelize: Sequelize,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    if (!transaction) {
      return this.sequelize.transaction((t) => this.execute(params, t));
    }
    const { session, signerId, reason } = params;
    const signer = await findPortalSignerOrFail(
      session,
      signerId,
      transaction,
      true,
    );

    const result = await this.declineSignatureUseCase.execute(
      { signatureRequestId: signer.signatureRequestId, signerId, reason },
      transaction,
    );

    await this.auditService.log(
      {
        organizationId: session.organizationId,
        customerAccountId: session.accountId,
        actor: {
          type: 'external',
          id: session.accountId,
          name: signer.name,
        },
        action: AuditAction.DECLINE,
        resourceType: AuditResourceType.SIGNATURE_REQUEST,
        resourceId: signer.signatureRequestId,
        severity: 'warning',
        metadata: { details: { signerId, reason } },
      },
      transaction,
    );
    return result;
  }
}
