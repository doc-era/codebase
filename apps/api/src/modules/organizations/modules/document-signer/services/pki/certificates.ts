import { createHash, KeyObject, verify, X509Certificate } from 'node:crypto';
import * as forge from 'node-forge';
import {
  childrenOf,
  DerNode,
  expectTag,
  parseDer,
  readBitStringBytes,
  readIntegerHex,
  readOid,
  TAG,
} from './der';

export const certificateToDer = (cert: forge.pki.Certificate): Buffer =>
  Buffer.from(
    forge.asn1.toDer(forge.pki.certificateToAsn1(cert)).getBytes(),
    'binary',
  );

export const toX509 = (cert: forge.pki.Certificate): X509Certificate =>
  new X509Certificate(certificateToDer(cert));

/** Digest used by each supported signature algorithm. */
const SIGNATURE_DIGESTS: Record<string, string> = {
  '1.2.840.113549.1.1.5': 'sha1', // sha1WithRSAEncryption
  '1.2.840.113549.1.1.14': 'sha224',
  '1.2.840.113549.1.1.11': 'sha256',
  '1.2.840.113549.1.1.12': 'sha384',
  '1.2.840.113549.1.1.13': 'sha512',
  '1.2.840.10045.4.1': 'sha1', // ecdsa-with-SHA1
  '1.2.840.10045.4.3.2': 'sha256',
  '1.2.840.10045.4.3.3': 'sha384',
  '1.2.840.10045.4.3.4': 'sha512',
};

/** Digest algorithms OCSP CertIDs may use. */
export const HASH_ALGORITHMS: Record<string, string> = {
  '1.3.14.3.2.26': 'sha1',
  '2.16.840.1.101.3.4.2.1': 'sha256',
  '2.16.840.1.101.3.4.2.2': 'sha384',
  '2.16.840.1.101.3.4.2.3': 'sha512',
};

export type SignedStructure = {
  /** The signed part (tbsCertList / tbsResponseData), exact bytes. */
  tbs: DerNode;
  algorithm: DerNode;
  signature: Buffer;
  /** Elements after the signature (e.g. the certs of an OCSP response). */
  rest: DerNode[];
};

/** SEQUENCE { tbs, AlgorithmIdentifier, BIT STRING signature, ... }. */
export const readSignedStructure = (node: DerNode): SignedStructure => {
  const [tbs, algorithm, signature, ...rest] = childrenOf(
    expectTag(node, TAG.SEQUENCE),
  );
  return {
    tbs: expectTag(tbs, TAG.SEQUENCE),
    algorithm: expectTag(algorithm, TAG.SEQUENCE),
    signature: readBitStringBytes(signature),
    rest,
  };
};

/**
 * Verifies `signature` over the exact `tbs` bytes. Unsupported algorithms
 * (e.g. RSASSA-PSS) and malformed keys count as not verified.
 */
export const verifySignedStructure = (
  signed: SignedStructure,
  publicKey: KeyObject,
): boolean => {
  try {
    const digest =
      SIGNATURE_DIGESTS[readOid(childrenOf(signed.algorithm)[0])] ?? null;
    if (!digest) return false;
    return verify(digest, signed.tbs.raw, publicKey, signed.signature);
  } catch {
    return false;
  }
};

/** `cert` names `issuer` as its issuer and its signature verifies with the issuer key. */
export const isIssuedBy = (
  cert: X509Certificate,
  issuer: X509Certificate,
): boolean => {
  try {
    return cert.checkIssued(issuer) && cert.verify(issuer.publicKey);
  } catch {
    return false;
  }
};

export const isValidAt = (cert: X509Certificate, date: Date): boolean =>
  new Date(cert.validFrom) <= date && date <= new Date(cert.validTo);

export type CertificateFields = {
  serialHex: string;
  /** serialNumber INTEGER value octets, as encoded. */
  serialBytes: Buffer;
  issuer: DerNode;
  subject: DerNode;
  /** subjectPublicKey BIT STRING value (what OCSP key hashes cover). */
  publicKeyBits: Buffer;
};

/** Raw fields of a certificate's TBSCertificate. */
export const readCertificateFields = (
  cert: X509Certificate,
): CertificateFields => {
  const tbs = childrenOf(readSignedStructure(parseDer(cert.raw)).tbs);
  // version is an optional explicit [0]
  const fields = tbs[0].tag === 0xa0 ? tbs.slice(1) : tbs;
  const [serial, , issuer, , subject, spki] = fields;
  return {
    serialHex: readIntegerHex(serial),
    serialBytes: serial.content,
    issuer: expectTag(issuer, TAG.SEQUENCE),
    subject: expectTag(subject, TAG.SEQUENCE),
    publicKeyBits: readBitStringBytes(
      childrenOf(expectTag(spki, TAG.SEQUENCE))[1],
    ),
  };
};

const decodeString = (node: DerNode): string =>
  node.tag === 0x1e // BMPString
    ? Buffer.from(node.content).swap16().toString('utf16le')
    : node.content.toString('utf8');

/**
 * Comparable form of a Name: attribute types and values, case and repeated
 * whitespace ignored (RFC 5280, 7.1), RDN order kept.
 */
export const nameKey = (name: DerNode): string =>
  childrenOf(expectTag(name, TAG.SEQUENCE))
    .map((rdn) =>
      childrenOf(expectTag(rdn, TAG.SET))
        .map((attribute) => {
          const [type, value] = childrenOf(attribute);
          return `${readOid(type)}=${decodeString(value)
            .trim()
            .replace(/\s+/g, ' ')
            .toLowerCase()}`;
        })
        .sort()
        .join('+'),
    )
    .join(',');

export const hash = (algorithm: string, data: Buffer): Buffer =>
  createHash(algorithm).update(data).digest();

/** Certificates from a DER or PEM certificate or a PKCS#7 (.p7b) bundle. */
export const loadCertificates = (data: Buffer): X509Certificate[] => {
  const text = data.toString('latin1');
  if (text.includes('-----BEGIN CERTIFICATE-----')) {
    return Array.from(
      text.matchAll(
        /-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g,
      ),
      ([pem]) => new X509Certificate(pem),
    );
  }
  try {
    return [new X509Certificate(data)];
  } catch {
    // not a single certificate: try PKCS#7 below
  }
  const pkcs7Der = text.includes('-----BEGIN')
    ? Buffer.from(
        text.replace(/-----(BEGIN|END)[^-]+-----/g, '').replace(/\s/g, ''),
        'base64',
      )
    : data;
  const message = forge.pkcs7.messageFromAsn1(
    forge.asn1.fromDer(pkcs7Der.toString('binary')),
  ) as { certificates?: forge.pki.Certificate[] };
  return (message.certificates ?? []).map(toX509);
};

/**
 * The certificate that issued `cert`: from the bundled chain first, then from
 * the AIA caIssuers URLs. A candidate is accepted only if its key verifies
 * `cert`'s signature, so a downloaded file can't impersonate the issuer.
 */
export const resolveIssuer = async (
  cert: X509Certificate,
  bundled: X509Certificate[],
  caIssuersUrls: string[],
  download: (url: string) => Promise<Buffer>,
): Promise<X509Certificate | null> => {
  const fromBundle = bundled.find((candidate) => isIssuedBy(cert, candidate));
  if (fromBundle) return fromBundle;

  for (const url of caIssuersUrls) {
    try {
      const found = loadCertificates(await download(url)).find((candidate) =>
        isIssuedBy(cert, candidate),
      );
      if (found) return found;
    } catch {
      // try the next URL
    }
  }
  return null;
};
