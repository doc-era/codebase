import { RevocationReason } from '../../types/revocation.types';

/** CRLReason codes (RFC 5280, 5.3.1); 7 is not used. */
const REASONS: Record<number, RevocationReason> = {
  0: RevocationReason.UNSPECIFIED,
  1: RevocationReason.KEY_COMPROMISE,
  2: RevocationReason.CA_COMPROMISE,
  3: RevocationReason.AFFILIATION_CHANGED,
  4: RevocationReason.SUPERSEDED,
  5: RevocationReason.CESSATION_OF_OPERATION,
  6: RevocationReason.CERTIFICATE_HOLD,
  8: RevocationReason.REMOVE_FROM_CRL,
  9: RevocationReason.PRIVILEGE_WITHDRAWN,
  10: RevocationReason.AA_COMPROMISE,
};

export const revocationReasonFromCode = (code: number): RevocationReason =>
  REASONS[code] ?? RevocationReason.UNSPECIFIED;
