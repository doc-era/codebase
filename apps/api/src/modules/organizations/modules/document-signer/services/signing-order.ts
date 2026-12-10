import {
  SignatureRequestSigner,
  SignerStatus,
} from '../../../../../database/models/signature-request-signer.model';

type SignerTurnInfo = Pick<SignatureRequestSigner, 'order' | 'status'>;

/**
 * In a sequential flow a signer may sign only once every signer with a lower
 * order has signed. `allSigners` are all the signers of the request.
 * Callers decide whether the request is sequential.
 */
export const canSignerSignNow = (
  allSigners: SignerTurnInfo[],
  signer: Pick<SignatureRequestSigner, 'order'>,
): boolean =>
  allSigners.every(
    (s) => !(s.order < signer.order && s.status !== SignerStatus.SIGNED),
  );
