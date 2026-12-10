import { BadRequestException, Injectable } from '@nestjs/common';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import { AuditAction } from '../../../database/enums/audit-action.enum';
import { AuditResourceType } from '../../../database/enums/audit-resource-type.enum';
import Customer from '../../../database/models/customer.model';
import CustomerAccount from '../../../database/models/customer-account.model';
import { SignatureAuthMethod } from '../../../database/models/signature.model';
import {
  isCnpj,
  isValidCpf,
  normalizeTaxId,
} from '../../../shared/utils/tax-id';
import { AuditService } from '../../audit/audit.service';
import { SignatureCoreService } from '../../organizations/modules/document-signer/services/signature-core.service';
import type { PortalSession } from '../auth/portal-jwt.strategy';
import { findPortalSignerOrFail } from './portal-signer-access';

type Params = {
  session: PortalSession;
  signerId: string;
  cpf: string;
  signatureImageId?: string;
  ipAddress?: string;
  userAgent?: string;
};
type Response = { status: 'signed'; requestCompleted: boolean };

export const CPF_MISMATCH_MESSAGE =
  'O CPF informado não confere com o cadastro';

/**
 * The session client signs: the portal session authenticates (instead of the
 * token + e-mail code), the CPF typed must be the one on file (the client's
 * own CPF, or the representative's for a company client) and the signing
 * itself is SignatureCoreService's: biometric match required, turn, expiry,
 * evidence and completion, exactly as the public flow.
 */
@Injectable()
export class SignPortalSignatureUseCase implements IUseCase<Params, Response> {
  constructor(
    private readonly signatureCoreService: SignatureCoreService,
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
    const { session, signerId, signatureImageId, ipAddress, userAgent } =
      params;

    // Locked so two concurrent requests for the same signer cannot both sign
    const signer = await findPortalSignerOrFail(
      session,
      signerId,
      transaction,
      true,
    );

    const { cpf, evidence } = await this.checkCpf(
      session,
      params.cpf,
      transaction,
    );

    const { requestCompleted } = await this.signatureCoreService.signAsSigner(
      {
        signer,
        cpf,
        signatureImageId,
        authenticationMethod: SignatureAuthMethod.PORTAL_SESSION,
        metadata: {
          accountId: session.accountId,
          customerId: session.customerId,
        },
        additionalValidation: { cpf, ...evidence },
        ipAddress,
        userAgent,
      },
      transaction,
    );

    await this.auditService.log(
      {
        organizationId: session.organizationId,
        customerAccountId: session.accountId,
        actor: { type: 'external', id: session.accountId, name: signer.name },
        action: AuditAction.SIGN,
        resourceType: AuditResourceType.SIGNATURE_REQUEST,
        resourceId: signer.signatureRequestId,
        severity: 'warning',
        ipAddress,
        userAgent,
        metadata: {
          details: {
            signerId,
            authenticationMethod: SignatureAuthMethod.PORTAL_SESSION,
            ...evidence,
          },
        },
      },
      transaction,
    );

    return { status: 'signed', requestCompleted };
  }

  /**
   * CPF client: the typed CPF must be the client's document. Company client
   * (14-digit document): it must be the account's representative CPF, and the
   * evidence records who signed on behalf of whom. Digits only on both sides.
   */
  private async checkCpf(
    session: PortalSession,
    typed: string,
    transaction: Transaction,
  ): Promise<{
    cpf: string;
    evidence: { onBehalfOf?: string; representativeName?: string };
  }> {
    const cpf = normalizeTaxId(typed);
    if (!isValidCpf(cpf)) {
      throw new BadRequestException('CPF inválido');
    }

    const customer = await Customer.findOne({
      where: { id: session.customerId, organizationId: session.organizationId },
      transaction,
    });
    const account = await CustomerAccount.findOne({
      where: {
        id: session.accountId,
        customerId: session.customerId,
        organizationId: session.organizationId,
      },
      transaction,
    });
    const document = normalizeTaxId(customer?.document ?? '');

    if (customer && account && isCnpj(document)) {
      if (cpf !== normalizeTaxId(account.representativeCpf ?? '')) {
        throw new BadRequestException(CPF_MISMATCH_MESSAGE);
      }
      return {
        cpf,
        evidence: {
          onBehalfOf: customer.name,
          // Only the representative recorded on the account; never the
          // org-entered signer name (the manifest then prints "Em nome de X")
          ...(account.representativeName
            ? { representativeName: account.representativeName }
            : {}),
        },
      };
    }

    if (!customer || document.length !== 11 || cpf !== document) {
      throw new BadRequestException(CPF_MISMATCH_MESSAGE);
    }
    return { cpf, evidence: {} };
  }
}
