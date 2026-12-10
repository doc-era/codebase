import { Injectable } from '@nestjs/common';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import { AuditAction } from '../../../database/enums/audit-action.enum';
import { AuditResourceType } from '../../../database/enums/audit-resource-type.enum';
import BiometricVerification, {
  BiometricVerificationStatus,
} from '../../../database/models/biometric-verification.model';
import { SignerStatus } from '../../../database/models/signature-request-signer.model';
import { AuditService } from '../../audit/audit.service';
import { UpdateSignerBiometricVerificationUseCase } from '../../organizations/modules/document-signer/useCases/update-signer-biometric-verification.useCase';
import type { PortalSession } from '../auth/portal-jwt.strategy';
import { findPortalSignerOrFail } from './portal-signer-access';

type Params = { session: PortalSession; signerId: string };
export type PortalBiometricStatus =
  | 'none'
  | 'pending'
  | 'completed'
  | 'failed'
  | 'expired';
type Response = { status: PortalBiometricStatus; attached: boolean };

/**
 * Status of the latest biometric verification bound to the session client's
 * signer. When it is a COMPLETED match not yet consumed (and the signer is
 * still pending without one), it is attached here, once, with the same rules
 * as the public flow (UpdateSignerBiometricVerificationUseCase.attachToSigner).
 * Verifications bound to anyone else are never looked at.
 */
@Injectable()
export class CheckPortalBiometricUseCase implements IUseCase<Params, Response> {
  constructor(
    private readonly updateSignerBiometricVerificationUseCase: UpdateSignerBiometricVerificationUseCase,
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
    // Locked: two polls must not both attach
    const signer = await findPortalSignerOrFail(
      session,
      signerId,
      transaction,
      true,
    );

    const latest = await BiometricVerification.findOne({
      where: { signatureRequestSignerId: signer.id },
      order: [
        ['createdAt', 'DESC'],
        ['id', 'DESC'],
      ],
      transaction,
    });
    const status = statusOf(latest);

    if (
      latest &&
      status === 'completed' &&
      !latest.consumedAt &&
      !signer.biometricVerificationId &&
      signer.status === SignerStatus.PENDING
    ) {
      await this.updateSignerBiometricVerificationUseCase.attachToSigner(
        signer,
        latest.id,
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
          action: AuditAction.VERIFY_IDENTITY,
          resourceType: AuditResourceType.SIGNATURE_REQUEST,
          resourceId: signer.signatureRequestId,
          metadata: {
            details: { signerId, biometricVerificationId: latest.id },
          },
        },
        transaction,
      );
    }

    return { status, attached: !!signer.biometricVerificationId };
  }
}

function statusOf(v: BiometricVerification | null): PortalBiometricStatus {
  if (!v) return 'none';
  switch (v.verificationStatus) {
    case BiometricVerificationStatus.COMPLETED:
      return v.isMatch ? 'completed' : 'failed';
    case BiometricVerificationStatus.FAILED:
      return 'failed';
    case BiometricVerificationStatus.EXPIRED:
      return 'expired';
    default:
      return new Date() > v.expiresAt ? 'expired' : 'pending';
  }
}
