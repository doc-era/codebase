import * as forge from 'node-forge';

const OID_AUTHORITY_INFO_ACCESS = '1.3.6.1.5.5.7.1.1';
const OID_CRL_DISTRIBUTION_POINTS = '2.5.29.31';
const OID_ACCESS_OCSP = '1.3.6.1.5.5.7.48.1';
const OID_ACCESS_CA_ISSUERS = '1.3.6.1.5.5.7.48.2';
/** GeneralName uniformResourceIdentifier: [6] IA5String */
const URI_TAG = 6;

const findExtension = (cert: forge.pki.Certificate, oid: string) =>
  cert.extensions.find((ext) => ext.id === oid);

const parseExtension = (
  cert: forge.pki.Certificate,
  oid: string,
): forge.asn1.Asn1 | null => {
  const ext = findExtension(cert, oid);
  if (!ext?.value || typeof ext.value !== 'string') return null;
  try {
    return forge.asn1.fromDer(ext.value);
  } catch {
    return null;
  }
};

const isHttpUrl = (value: string) => /^https?:\/\//i.test(value);

/** Every URI GeneralName anywhere under `node`. */
const collectUris = (node: forge.asn1.Asn1, out: string[] = []): string[] => {
  if (
    node.tagClass === forge.asn1.Class.CONTEXT_SPECIFIC &&
    node.type === URI_TAG &&
    !node.constructed &&
    typeof node.value === 'string'
  ) {
    out.push(node.value);
  } else if (Array.isArray(node.value)) {
    node.value.forEach((child) => collectUris(child, out));
  }
  return out;
};

/**
 * URLs from the Authority Information Access extension for one access
 * method. The extension is parsed as ASN.1: a regex over the raw DER runs
 * into the bytes of the next entry and returns a corrupted URL.
 */
const authorityInfoAccessUrls = (
  cert: forge.pki.Certificate,
  accessMethod: string,
): string[] => {
  const aia = parseExtension(cert, OID_AUTHORITY_INFO_ACCESS);
  if (!aia || !Array.isArray(aia.value)) return [];

  return aia.value
    .filter((description) => {
      const [method] = (description.value as forge.asn1.Asn1[]) ?? [];
      return (
        method?.type === forge.asn1.Type.OID &&
        forge.asn1.derToOid(method.value as string) === accessMethod
      );
    })
    .flatMap((description) => collectUris(description))
    .filter(isHttpUrl);
};

/** OCSP responder URLs (AIA id-ad-ocsp). */
export const getOcspUrls = (cert: forge.pki.Certificate): string[] =>
  authorityInfoAccessUrls(cert, OID_ACCESS_OCSP);

/** Issuer certificate URLs (AIA id-ad-caIssuers). */
export const getCaIssuersUrls = (cert: forge.pki.Certificate): string[] =>
  authorityInfoAccessUrls(cert, OID_ACCESS_CA_ISSUERS);

/** HTTP(S) CRL URLs from the CRL Distribution Points extension. */
export const getCrlUrls = (cert: forge.pki.Certificate): string[] => {
  const cdp = parseExtension(cert, OID_CRL_DISTRIBUTION_POINTS);
  return cdp ? collectUris(cdp).filter(isHttpUrl) : [];
};
