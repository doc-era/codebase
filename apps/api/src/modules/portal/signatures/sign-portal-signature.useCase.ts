import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../shared/i18n/app.exception';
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

export const CPF_MISMATCH_CODE = 'errors.portal.signatures.cpfMismatch';
export const NO_CPF_ON_FILE_CODE = 'errors.portal.signatures.noCpfOnFile';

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

    const { cpf, evidence, account } = await this.checkCpf(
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
        // The portal account that signed: the manifest prints its email
        // ("Conta do portal"), since the signer's email is the one the firm
        // typed when picking the client
        metadata: {
          accountId: session.accountId,
          customerId: session.customerId,
          accountEmail: account.email,
          accountName: account.name,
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
   * A client with no CPF on file (no CPF document, or a company without a
   * representative CPF) gets its own message: it cannot sign until the firm
   * updates the record.
   */
  private async checkCpf(
    session: PortalSession,
    typed: string,
    transaction: Transaction,
  ): Promise<{
    cpf: string;
    evidence: { onBehalfOf?: string; representativeName?: string };
    account: { email: string; name: string };
  }> {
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
    if (!customer || !account) {
      throw new AppException(HttpStatus.BAD_REQUEST, CPF_MISMATCH_CODE);
    }
    const document = normalizeTaxId(customer.document ?? '');
    const company = isCnpj(document);
    const cpfOnFile = company
      ? normalizeTaxId(account.representativeCpf ?? '')
      : document;
    if (cpfOnFile.length !== 11) {
      throw new AppException(HttpStatus.BAD_REQUEST, NO_CPF_ON_FILE_CODE);
    }

    const cpf = normalizeTaxId(typed);
    if (!isValidCpf(cpf)) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.portal.signatures.invalidCpf',
      );
    }
    if (cpf !== cpfOnFile) {
      throw new AppException(HttpStatus.BAD_REQUEST, CPF_MISMATCH_CODE);
    }
    const accountEvidence = {
      email: account.email,
      name: account.representativeName || customer.name,
    };

    if (company) {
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
        account: accountEvidence,
      };
    }
    return { cpf, evidence: {}, account: accountEvidence };
  }
}
