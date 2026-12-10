import { Injectable, NotFoundException } from '@nestjs/common';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import {
  SignatureRequestSigner,
  SignerStatus,
} from '../../../database/models/signature-request-signer.model';
import { SignatureFlowType } from '../../../database/models/signature-request.model';
import type { PortalSession } from '../auth/portal-jwt.strategy';
import {
  PORTAL_VISIBLE_REQUEST_STATUSES,
  PortalSignatureItem,
  portalSignatureRequestInclude,
  toPortalSignatureItem,
} from './portal-signature-item';

type Params = { session: PortalSession; signerId: string };
type Response = PortalSignatureItem & {
  flowType: SignatureFlowType;
  biometricVerified: boolean;
};

@Injectable()
export class GetPortalSignatureUseCase implements IUseCase<Params, Response> {
  public async execute({ session, signerId }: Params): Promise<Response> {
    const signer = await SignatureRequestSigner.findOne({
      where: {
        id: signerId,
        customerId: session.customerId,
        status: [SignerStatus.PENDING, SignerStatus.SIGNED],
      },
      include: [
        {
          ...portalSignatureRequestInclude,
          where: {
            organizationId: session.organizationId,
            status: PORTAL_VISIBLE_REQUEST_STATUSES,
          },
        },
      ],
    });
    if (!signer) throw new NotFoundException('Assinatura não encontrada');
    return {
      ...toPortalSignatureItem(signer),
      flowType: signer.signatureRequest.flowType,
      biometricVerified: Boolean(signer.biometricVerificationId),
    };
  }
}
