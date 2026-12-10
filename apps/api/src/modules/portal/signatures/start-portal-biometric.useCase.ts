import { Injectable } from '@nestjs/common';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import { AuditAction } from '../../../database/enums/audit-action.enum';
import { AuditResourceType } from '../../../database/enums/audit-resource-type.enum';
import { AuditService } from '../../audit/audit.service';
import { GenerateVerificationTokenUseCase } from '../../biometric-verification/useCases/generate-verification-token.useCase';
import type { PortalSession } from '../auth/portal-jwt.strategy';
import { findPortalSignerOrFail } from './portal-signer-access';

type Params = { session: PortalSession; signerId: string };
type Response = { token: string; url: string; qrCodeDataUrl: string };

/**
 * Starts a biometric verification for the session client's signer: the
 * verification is bound to that signer (same 24 h token and binding as the
 * public flow) and only it can attach the result.
 */
@Injectable()
export class StartPortalBiometricUseCase implements IUseCase<Params, Response> {
  constructor(
    private readonly generateVerificationTokenUseCase: GenerateVerificationTokenUseCase,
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
    const { session, signerId } = params;
    const signer = await findPortalSignerOrFail(session, signerId, transaction);

    // Refuses a signer that is no longer pending
    const verification = await this.generateVerificationTokenUseCase.execute(
      { signerId: signer.id },
      transaction,
    );

    await this.auditService.log(
      {
        organizationId: session.organizationId,
        customerAccountId: session.accountId,
        actor: { type: 'external', id: session.accountId, name: signer.name },
        action: AuditAction.CREATE,
        resourceType: AuditResourceType.BIOMETRIC_VERIFICATION,
        resourceId: verification.id,
        metadata: { details: { signerId } },
      },
      transaction,
    );

    return {
      token: verification.token,
      url: verification.verificationUrl,
      qrCodeDataUrl: verification.qrCodeDataUrl,
    };
  }
}
