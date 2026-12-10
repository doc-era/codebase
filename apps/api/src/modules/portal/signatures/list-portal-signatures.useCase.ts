import { Injectable } from '@nestjs/common';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import { SignatureRequestSigner } from '../../../database/models/signature-request-signer.model';
import type { PortalSession } from '../auth/portal-jwt.strategy';
import {
  PortalSignatureItem,
  toPortalSignatureItem,
} from './portal-signature-item';
import { portalVisibleSignerQuery } from './portal-signer-access';

type Params = { session: PortalSession };
type Response = { items: PortalSignatureItem[] };

@Injectable()
export class ListPortalSignaturesUseCase implements IUseCase<Params, Response> {
  public async execute({ session }: Params): Promise<Response> {
    const signers = await SignatureRequestSigner.findAll(
      portalVisibleSignerQuery(session),
    );
    const items = signers.map(toPortalSignatureItem);
    // Pending first, then newest first
    items.sort(
      (a, b) =>
        Number(a.status === 'signed') - Number(b.status === 'signed') ||
        b.createdAt.getTime() - a.createdAt.getTime(),
    );
    return { items };
  }
}
