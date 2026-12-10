import { Injectable } from '@nestjs/common';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import { SignatureFlowType } from '../../../database/models/signature-request.model';
import type { PortalSession } from '../auth/portal-jwt.strategy';
import {
  PortalSignatureItem,
  findRequestsWithSignedCopy,
  toPortalSignatureItem,
} from './portal-signature-item';
import { findPortalSignerOrFail } from './portal-signer-access';

type Params = { session: PortalSession; signerId: string };
type Response = PortalSignatureItem & {
  flowType: SignatureFlowType;
  biometricVerified: boolean;
};

@Injectable()
export class GetPortalSignatureUseCase implements IUseCase<Params, Response> {
  public async execute({ session, signerId }: Params): Promise<Response> {
    const signer = await findPortalSignerOrFail(session, signerId);
    return {
      ...toPortalSignatureItem(
        signer,
        await findRequestsWithSignedCopy(session, [signer]),
      ),
      flowType: signer.signatureRequest.flowType,
      biometricVerified: Boolean(signer.biometricVerificationId),
    };
  }
}
