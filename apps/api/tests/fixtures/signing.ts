/**
 * Real PKI + PDF fixtures for the signing specs.
 *
 * Everything is generated in-process (RSA keys via node:crypto, certificates,
 * P12, CRLs and OCSP responses via node-forge, PDFs via pdf-lib), so specs
 * exercise the real signing code without network access or checked-in keys.
 */
import { createHash, createPublicKey, generateKeyPairSync } from 'node:crypto';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import * as forge from 'node-forge';
import {
  decodePDFRawStream,
  PDFArray,
  PDFDocument,
  PDFName,
  PDFRawStream,
  StandardFonts,
} from 'pdf-lib';
import { of, throwError } from 'rxjs';
import {
  defaultMessagesProvider,
  I18nService,
} from '../../src/shared/i18n/i18n.service';

const { asn1 } = forge;

export type KeyPair = {
  privateKey: forge.pki.rsa.PrivateKey;
  publicKey: forge.pki.rsa.PublicKey;
};

export type IssuedCert = {
  cert: forge.pki.Certificate;
  keys: KeyPair;
  /** DER encoding, as embedded in a PDF DSS. */
  der: Buffer;
};

export type CertOptions = {
  commonName: string;
  organization?: string;
  organizationalUnit?: string;
  /** Issuing CA; omit for a self-signed certificate. */
  issuer?: IssuedCert;
  /** Hex serial; random when omitted. */
  serial?: string;
  notBefore?: Date;
  notAfter?: Date;
  isCa?: boolean;
  nonRepudiation?: boolean;
  ocspUrl?: string;
  caIssuersUrl?: string;
  crlUrl?: string;
  /** Extended key usage OIDs (e.g. id-kp-OCSPSigning). */
  extKeyUsage?: string[];
};

const DAY = 24 * 60 * 60 * 1000;

export const generateKeys = (): KeyPair => {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs1', format: 'pem' },
  });
  return {
    privateKey: forge.pki.privateKeyFromPem(privateKey),
    publicKey: forge.pki.publicKeyFromPem(publicKey),
  };
};

export const randomSerial = (): string =>
  // Leading 0x01 keeps the INTEGER positive and the hex stable.
  `01${forge.util.bytesToHex(forge.random.getBytesSync(8))}`;

const certToDer = (cert: forge.pki.Certificate): Buffer =>
  Buffer.from(
    asn1.toDer(forge.pki.certificateToAsn1(cert)).getBytes(),
    'binary',
  );

/** AuthorityInfoAccess extension value (SEQUENCE OF AccessDescription). */
const authorityInfoAccess = (entries: Array<[string, string]>) =>
  asn1
    .toDer(
      asn1.create(
        asn1.Class.UNIVERSAL,
        asn1.Type.SEQUENCE,
        true,
        entries.map(([oid, url]) =>
          asn1.create(asn1.Class.UNIVERSAL, asn1.Type.SEQUENCE, true, [
            asn1.create(
              asn1.Class.UNIVERSAL,
              asn1.Type.OID,
              false,
              asn1.oidToDer(oid).getBytes(),
            ),
            // GeneralName uniformResourceIdentifier [6] IA5String
            asn1.create(asn1.Class.CONTEXT_SPECIFIC, 6, false, url),
          ]),
        ),
      ),
    )
    .getBytes();

export const issueCertificate = (options: CertOptions): IssuedCert => {
  const keys = generateKeys();
  const cert = forge.pki.createCertificate();
  cert.publicKey = keys.publicKey;
  cert.serialNumber = options.serial ?? randomSerial();
  // X.509 times have second precision; keep the fixtures comparable.
  const wholeSeconds = (ms: number) => new Date(Math.floor(ms / 1000) * 1000);
  cert.validity.notBefore = options.notBefore ?? wholeSeconds(Date.now() - DAY);
  cert.validity.notAfter =
    options.notAfter ?? wholeSeconds(Date.now() + 365 * DAY);

  const subject: forge.pki.CertificateField[] = [
    { shortName: 'C', value: 'BR' },
    ...(options.organization
      ? [{ shortName: 'O', value: options.organization }]
      : []),
    ...(options.organizationalUnit
      ? [{ shortName: 'OU', value: options.organizationalUnit }]
      : []),
    { shortName: 'CN', value: options.commonName },
  ];
  cert.setSubject(subject);
  cert.setIssuer(
    options.issuer ? options.issuer.cert.subject.attributes : subject,
  );

  const extensions: any[] = [
    { name: 'basicConstraints', cA: !!options.isCa },
    options.isCa
      ? { name: 'keyUsage', keyCertSign: true, cRLSign: true }
      : {
          name: 'keyUsage',
          digitalSignature: true,
          nonRepudiation: !!options.nonRepudiation,
          keyEncipherment: true,
        },
  ];
  const aia: Array<[string, string]> = [];
  if (options.ocspUrl) aia.push(['1.3.6.1.5.5.7.48.1', options.ocspUrl]);
  if (options.caIssuersUrl) {
    aia.push(['1.3.6.1.5.5.7.48.2', options.caIssuersUrl]);
  }
  if (aia.length > 0) {
    extensions.push({
      id: '1.3.6.1.5.5.7.1.1',
      name: 'authorityInfoAccess',
      value: authorityInfoAccess(aia),
    });
  }
  if (options.extKeyUsage) {
    extensions.push({
      id: '2.5.29.37',
      name: 'extKeyUsage',
      value: asn1
        .toDer(
          asn1.create(
            asn1.Class.UNIVERSAL,
            asn1.Type.SEQUENCE,
            true,
            options.extKeyUsage.map((oid) =>
              asn1.create(
                asn1.Class.UNIVERSAL,
                asn1.Type.OID,
                false,
                asn1.oidToDer(oid).getBytes(),
              ),
            ),
          ),
        )
        .getBytes(),
    });
  }
  if (options.crlUrl) {
    extensions.push({
      name: 'cRLDistributionPoints',
      altNames: [{ type: 6, value: options.crlUrl }],
    });
  }
  cert.setExtensions(extensions);

  const signingKey = options.issuer
    ? options.issuer.keys.privateKey
    : keys.privateKey;
  cert.sign(signingKey, forge.md.sha256.create());

  return { cert, keys, der: certToDer(cert) };
};

export const createCa = (
  commonName = 'AC Teste Doc Era',
  organization = 'ICP-Brasil',
): IssuedCert => issueCertificate({ commonName, organization, isCa: true });

/**
 * PKCS#12 with the signer's key. `certs` defaults to [leaf, ...chain], the
 * order most exporters use.
 */
export const buildP12 = (
  leaf: IssuedCert,
  password: string,
  chain: IssuedCert[] = [],
  certs: forge.pki.Certificate[] = [leaf.cert, ...chain.map((c) => c.cert)],
): Buffer => {
  const p12Asn1 = forge.pkcs12.toPkcs12Asn1(
    leaf.keys.privateKey,
    certs.length > 0 ? certs : (null as any),
    password,
    { algorithm: '3des' },
  );
  return Buffer.from(asn1.toDer(p12Asn1).getBytes(), 'binary');
};

/** A signer (leaf issued by a fresh CA) packaged as a P12. */
export const createSigner = (
  options: Partial<CertOptions> & { password?: string } = {},
) => {
  const ca = options.issuer ?? createCa();
  const password = options.password ?? 'senha-teste';
  const leaf = issueCertificate({
    commonName: 'FULANO DE TAL:12345678901',
    organization: 'ICP-Brasil',
    ...options,
    issuer: ca,
  });
  return { ca, leaf, password, p12: buildP12(leaf, password, [ca]) };
};

// --- CRL -------------------------------------------------------------------

const utcTime = (date: Date) =>
  asn1.create(
    asn1.Class.UNIVERSAL,
    asn1.Type.UTCTIME,
    false,
    asn1.dateToUtcTime(date),
  );

const sha256WithRsa = () =>
  asn1.create(asn1.Class.UNIVERSAL, asn1.Type.SEQUENCE, true, [
    asn1.create(
      asn1.Class.UNIVERSAL,
      asn1.Type.OID,
      false,
      asn1.oidToDer(forge.pki.oids.sha256WithRSAEncryption).getBytes(),
    ),
    asn1.create(asn1.Class.UNIVERSAL, asn1.Type.NULL, false, ''),
  ]);

/** Extension (OID, critical flag, DER value) for CRLs and entries. */
const extension = (oid: string, value: forge.asn1.Asn1, critical = false) =>
  asn1.create(asn1.Class.UNIVERSAL, asn1.Type.SEQUENCE, true, [
    asn1.create(
      asn1.Class.UNIVERSAL,
      asn1.Type.OID,
      false,
      asn1.oidToDer(oid).getBytes(),
    ),
    ...(critical
      ? [asn1.create(asn1.Class.UNIVERSAL, asn1.Type.BOOLEAN, false, '\xff')]
      : []),
    asn1.create(
      asn1.Class.UNIVERSAL,
      asn1.Type.OCTETSTRING,
      false,
      asn1.toDer(value).getBytes(),
    ),
  ]);

/** X.509 v2 CRL (DER) for the CA `ca`, signed by `ca` unless `signer` is set. */
export const buildCrl = (
  ca: IssuedCert,
  options: {
    revoked?: Array<{ serial: string; date?: Date; reason?: number }>;
    thisUpdate?: Date;
    nextUpdate?: Date | null;
    /** Signs with this key instead of the CA's (keeps the CA's name). */
    signer?: IssuedCert;
    /** Uses this certificate's subject as the CRL issuer name. */
    issuerName?: IssuedCert;
    /** IssuingDistributionPoint fullName URIs. */
    distributionPointUrls?: string[];
    /** IssuingDistributionPoint onlyContainsCACerts. */
    onlyContainsCaCerts?: boolean;
    /** Adds a deltaCRLIndicator (critical). */
    delta?: boolean;
  } = {},
): Buffer => {
  const thisUpdate = options.thisUpdate ?? new Date(Date.now() - 60 * 1000);
  const nextUpdate =
    options.nextUpdate === null
      ? null
      : (options.nextUpdate ?? new Date(Date.now() + DAY));
  const revoked = options.revoked ?? [];
  const seq = (value: forge.asn1.Asn1[]) =>
    asn1.create(asn1.Class.UNIVERSAL, asn1.Type.SEQUENCE, true, value);

  const crlExtensions: forge.asn1.Asn1[] = [];
  if (options.distributionPointUrls || options.onlyContainsCaCerts) {
    crlExtensions.push(
      extension(
        '2.5.29.28',
        seq([
          ...(options.distributionPointUrls
            ? [
                // distributionPoint [0] { fullName [0] GeneralNames }
                asn1.create(asn1.Class.CONTEXT_SPECIFIC, 0, true, [
                  asn1.create(
                    asn1.Class.CONTEXT_SPECIFIC,
                    0,
                    true,
                    options.distributionPointUrls.map((url) =>
                      asn1.create(asn1.Class.CONTEXT_SPECIFIC, 6, false, url),
                    ),
                  ),
                ]),
              ]
            : []),
          ...(options.onlyContainsCaCerts
            ? [asn1.create(asn1.Class.CONTEXT_SPECIFIC, 2, false, '\xff')]
            : []),
        ]),
        true,
      ),
    );
  }
  if (options.delta) {
    crlExtensions.push(
      extension(
        '2.5.29.27',
        asn1.create(asn1.Class.UNIVERSAL, asn1.Type.INTEGER, false, '\x01'),
        true,
      ),
    );
  }

  const tbs = seq([
    asn1.create(asn1.Class.UNIVERSAL, asn1.Type.INTEGER, false, '\x01'), // v2
    sha256WithRsa(),
    forge.pki.distinguishedNameToAsn1((options.issuerName ?? ca).cert.subject),
    utcTime(thisUpdate),
    ...(nextUpdate ? [utcTime(nextUpdate)] : []),
    ...(revoked.length > 0
      ? [
          seq(
            revoked.map((r) =>
              seq([
                asn1.create(
                  asn1.Class.UNIVERSAL,
                  asn1.Type.INTEGER,
                  false,
                  forge.util.hexToBytes(r.serial),
                ),
                utcTime(r.date ?? new Date(Date.now() - DAY)),
                ...(r.reason !== undefined
                  ? [
                      seq([
                        extension(
                          '2.5.29.21',
                          asn1.create(
                            asn1.Class.UNIVERSAL,
                            asn1.Type.ENUMERATED,
                            false,
                            String.fromCharCode(r.reason),
                          ),
                        ),
                      ]),
                    ]
                  : []),
              ]),
            ),
          ),
        ]
      : []),
    ...(crlExtensions.length > 0
      ? [
          asn1.create(asn1.Class.CONTEXT_SPECIFIC, 0, true, [
            seq(crlExtensions),
          ]),
        ]
      : []),
  ]);

  const md = forge.md.sha256.create();
  md.update(asn1.toDer(tbs).getBytes());
  const signature = (options.signer ?? ca).keys.privateKey.sign(md);

  const crl = seq([
    tbs,
    sha256WithRsa(),
    asn1.create(
      asn1.Class.UNIVERSAL,
      asn1.Type.BITSTRING,
      false,
      `\x00${signature}`,
    ),
  ]);
  return Buffer.from(asn1.toDer(crl).getBytes(), 'binary');
};

export const toPem = (der: Buffer, label: string): Buffer =>
  Buffer.from(
    `-----BEGIN ${label}-----\n${der
      .toString('base64')
      .replace(/(.{64})/g, '$1\n')}\n-----END ${label}-----\n`,
  );

// --- OCSP ------------------------------------------------------------------

export type OcspCertStatus = 'good' | 'revoked' | 'unknown';

export const OID_KP_OCSP_SIGNING = '1.3.6.1.5.5.7.3.9';
const OID_OCSP_NONCE = '1.3.6.1.5.5.7.48.1.2';
const HASH_OIDS = {
  sha1: forge.pki.oids.sha1,
  sha256: forge.pki.oids.sha256,
} as const;

/** subjectPublicKey BIT STRING value, which OCSP issuerKeyHash covers. */
export const publicKeyBits = (cert: IssuedCert): Buffer =>
  createPublicKey(forge.pki.publicKeyToPem(cert.keys.publicKey)).export({
    type: 'pkcs1',
    format: 'der',
  }) as Buffer;

const binary = (value: Buffer) => value.toString('binary');
const digest = (algorithm: keyof typeof HASH_OIDS, data: Buffer | string) =>
  createHash(algorithm)
    .update(typeof data === 'string' ? Buffer.from(data, 'binary') : data)
    .digest();

/** A responder certificate the CA delegates OCSP signing to. */
export const issueOcspResponder = (
  ca: IssuedCert,
  options: Partial<CertOptions> = {},
): IssuedCert =>
  issueCertificate({
    commonName: 'OCSP Responder Teste',
    issuer: ca,
    extKeyUsage: [OID_KP_OCSP_SIGNING],
    ...options,
  });

/** The fields of an OCSPRequest the specs assert on (RFC 6960, 4.1.1). */
export const parseOcspRequest = (body: Buffer) => {
  const request = asn1.fromDer(binary(body));
  const [tbsRequest] = request.value as forge.asn1.Asn1[];
  const tbs = tbsRequest.value as forge.asn1.Asn1[];
  const requestList = tbs.find(
    (node) => node.tagClass === asn1.Class.UNIVERSAL,
  )!;
  const [singleRequest] = requestList.value as forge.asn1.Asn1[];
  const [certId] = singleRequest.value as forge.asn1.Asn1[];
  const [algorithm, nameHash, keyHash, serial] =
    certId.value as forge.asn1.Asn1[];
  const extensions = tbs.find(
    (node) => node.tagClass === asn1.Class.CONTEXT_SPECIFIC && node.type === 2,
  );
  const nonceExtension = extensions
    ? ((extensions.value[0] as forge.asn1.Asn1).value as forge.asn1.Asn1[])
        .map((ext) => ext.value as forge.asn1.Asn1[])
        .find(([oid]) => asn1.derToOid(oid.value as string) === OID_OCSP_NONCE)
    : undefined;
  const nonce = nonceExtension
    ? Buffer.from(
        asn1.fromDer(nonceExtension[nonceExtension.length - 1].value as string)
          .value as string,
        'binary',
      )
    : undefined;

  return {
    requestCount: (requestList.value as forge.asn1.Asn1[]).length,
    hashAlgorithm: asn1.derToOid(
      (algorithm.value as forge.asn1.Asn1[])[0].value as string,
    ),
    issuerNameHash: Buffer.from(nameHash.value as string, 'binary'),
    issuerKeyHash: Buffer.from(keyHash.value as string, 'binary'),
    serialNumber: forge.util.bytesToHex(serial.value as string),
    nonce,
  };
};

/**
 * RFC 6960 OCSPResponse about `subject`, issued by `issuer`.
 * `responseStatus` other than 0 produces an error response without
 * responseBytes. By default the issuer signs; `signer` signs instead (and is
 * embedded in `certs`), to model delegated or rogue responders.
 */
export const buildOcspResponse = (
  issuer: IssuedCert,
  subject: IssuedCert,
  options: {
    certStatus?: OcspCertStatus;
    responseStatus?: number;
    revokedAt?: Date;
    /** CRLReason code in RevokedInfo. */
    revocationReason?: number;
    signer?: IssuedCert;
    certs?: IssuedCert[];
    /** CertID serial (hex); defaults to the subject's. */
    serial?: string;
    /** CertID issuer hashes computed from this certificate instead. */
    certIdIssuer?: IssuedCert;
    hashAlgorithm?: keyof typeof HASH_OIDS;
    thisUpdate?: Date;
    nextUpdate?: Date | null;
    /** Nonce extension echoed in responseExtensions. */
    nonce?: Buffer;
  } = {},
): Buffer => {
  const responseStatus = asn1.create(
    asn1.Class.UNIVERSAL,
    asn1.Type.ENUMERATED,
    false,
    String.fromCharCode(options.responseStatus ?? 0),
  );
  if ((options.responseStatus ?? 0) !== 0) {
    return Buffer.from(
      asn1
        .toDer(
          asn1.create(asn1.Class.UNIVERSAL, asn1.Type.SEQUENCE, true, [
            responseStatus,
          ]),
        )
        .getBytes(),
      'binary',
    );
  }

  const seq = (value: forge.asn1.Asn1[]) =>
    asn1.create(asn1.Class.UNIVERSAL, asn1.Type.SEQUENCE, true, value);
  const octets = (value: Buffer) =>
    asn1.create(
      asn1.Class.UNIVERSAL,
      asn1.Type.OCTETSTRING,
      false,
      binary(value),
    );
  const oid = (value: string) =>
    asn1.create(
      asn1.Class.UNIVERSAL,
      asn1.Type.OID,
      false,
      asn1.oidToDer(value).getBytes(),
    );

  const hashAlgorithm = options.hashAlgorithm ?? 'sha1';
  const idIssuer = options.certIdIssuer ?? issuer;
  const certId = seq([
    seq([oid(HASH_OIDS[hashAlgorithm])]),
    octets(
      digest(
        hashAlgorithm,
        asn1
          .toDer(forge.pki.distinguishedNameToAsn1(idIssuer.cert.subject))
          .getBytes(),
      ),
    ),
    octets(digest(hashAlgorithm, publicKeyBits(idIssuer))),
    asn1.create(
      asn1.Class.UNIVERSAL,
      asn1.Type.INTEGER,
      false,
      forge.util.hexToBytes(options.serial ?? subject.cert.serialNumber),
    ),
  ]);

  const generalizedTime = (date: Date) =>
    asn1.create(
      asn1.Class.UNIVERSAL,
      asn1.Type.GENERALIZEDTIME,
      false,
      asn1.dateToGeneralizedTime(date),
    );

  const certStatus = options.certStatus ?? 'good';
  const certStatusAsn1 =
    certStatus === 'good'
      ? asn1.create(asn1.Class.CONTEXT_SPECIFIC, 0, false, '')
      : certStatus === 'revoked'
        ? asn1.create(asn1.Class.CONTEXT_SPECIFIC, 1, true, [
            generalizedTime(options.revokedAt ?? new Date(Date.now() - DAY)),
            ...(options.revocationReason !== undefined
              ? [
                  asn1.create(asn1.Class.CONTEXT_SPECIFIC, 0, true, [
                    asn1.create(
                      asn1.Class.UNIVERSAL,
                      asn1.Type.ENUMERATED,
                      false,
                      String.fromCharCode(options.revocationReason),
                    ),
                  ]),
                ]
              : []),
          ])
        : asn1.create(asn1.Class.CONTEXT_SPECIFIC, 2, false, '');

  const thisUpdate = options.thisUpdate ?? new Date(Date.now() - 60 * 1000);
  const nextUpdate =
    options.nextUpdate === null
      ? null
      : (options.nextUpdate ?? new Date(Date.now() + DAY));
  const signer = options.signer ?? issuer;

  const tbsResponseData = seq([
    // responderID byName [1]
    asn1.create(asn1.Class.CONTEXT_SPECIFIC, 1, true, [
      forge.pki.distinguishedNameToAsn1(signer.cert.subject),
    ]),
    generalizedTime(new Date()),
    seq([
      seq([
        certId,
        certStatusAsn1,
        generalizedTime(thisUpdate),
        ...(nextUpdate
          ? [
              asn1.create(asn1.Class.CONTEXT_SPECIFIC, 0, true, [
                generalizedTime(nextUpdate),
              ]),
            ]
          : []),
      ]),
    ]),
    ...(options.nonce
      ? [
          asn1.create(asn1.Class.CONTEXT_SPECIFIC, 1, true, [
            seq([
              seq([
                oid(OID_OCSP_NONCE),
                octets(
                  Buffer.from(
                    asn1.toDer(octets(options.nonce)).getBytes(),
                    'binary',
                  ),
                ),
              ]),
            ]),
          ]),
        ]
      : []),
  ]);

  const md = forge.md.sha256.create();
  md.update(asn1.toDer(tbsResponseData).getBytes());
  const signature = signer.keys.privateKey.sign(md);

  const certs =
    options.certs ??
    (options.signer && options.signer !== issuer ? [signer] : []);
  const basicResponse = seq([
    tbsResponseData,
    sha256WithRsa(),
    asn1.create(
      asn1.Class.UNIVERSAL,
      asn1.Type.BITSTRING,
      false,
      `\x00${signature}`,
    ),
    ...(certs.length > 0
      ? [
          asn1.create(asn1.Class.CONTEXT_SPECIFIC, 0, true, [
            seq(certs.map((c) => forge.pki.certificateToAsn1(c.cert))),
          ]),
        ]
      : []),
  ]);

  const response = seq([
    responseStatus,
    asn1.create(asn1.Class.CONTEXT_SPECIFIC, 0, true, [
      seq([
        oid('1.3.6.1.5.5.7.48.1.1'), // id-pkix-ocsp-basic
        octets(Buffer.from(asn1.toDer(basicResponse).getBytes(), 'binary')),
      ]),
    ]),
  ]);
  return Buffer.from(asn1.toDer(response).getBytes(), 'binary');
};

// --- PDFs ------------------------------------------------------------------

/**
 * Small PDF saved without object streams (the layout the renderer produces
 * and @signpdf/placeholder-plain needs).
 */
export const createPdf = async (pageCount = 1, text = 'Contrato de teste') => {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < pageCount; i++) {
    const page = pdf.addPage([595, 842]);
    page.drawText(`${text} - página ${i + 1}`, {
      x: 50,
      y: 780,
      size: 14,
      font,
    });
  }
  return Buffer.from(await pdf.save({ useObjectStreams: false }));
};

// --- Signature verification ------------------------------------------------

export type VerifiedSignature = {
  /** Digest of the ByteRange matches the CMS messageDigest attribute. */
  digestMatches: boolean;
  /** CMS signature over the signed attributes verifies with the signer cert. */
  signatureValid: boolean;
  /** ByteRange reaches the end of the file (nothing appended after signing). */
  coversWholeFile: boolean;
  signerCommonName: string | null;
  certificateCount: number;
};

const OID_MESSAGE_DIGEST = forge.pki.oids.messageDigest;

/**
 * Independent PAdES/CMS check used as the oracle in specs: for every
 * /ByteRange in the file, hash the covered bytes, compare with the signed
 * messageDigest and verify the RSA signature over the signed attributes.
 */
export const verifyPdfSignatures = (pdf: Buffer): VerifiedSignature[] => {
  const raw = pdf.toString('latin1');
  const byteRangeRe = /\/ByteRange\s*\[\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s*\]/g;
  const results: VerifiedSignature[] = [];

  for (const match of raw.matchAll(byteRangeRe)) {
    const [a, b, c, d] = match.slice(1).map(Number);
    // Placeholders left by @signpdf before signing use a literal ByteRange.
    if (b === 0 && c === 0) continue;

    const signedData = Buffer.concat([
      pdf.subarray(a, a + b),
      pdf.subarray(c, c + d),
    ]);
    // /Contents <hex> sits between the two ranges, zero-padded.
    const cmsDer = Buffer.from(raw.slice(a + b + 1, c - 1), 'hex');

    const p7 = forge.pkcs7.messageFromAsn1(
      asn1.fromDer(cmsDer.toString('binary'), {
        parseAllBytes: false,
      } as unknown as boolean),
    ) as any;
    const certs: forge.pki.Certificate[] = p7.certificates ?? [];
    const attrs: forge.asn1.Asn1[] = p7.rawCapture.authenticatedAttributes;
    const signature: string = p7.rawCapture.signature;

    const expectedDigest = createHash('sha256')
      .update(signedData)
      .digest('binary');
    const messageDigestAttr = attrs.find(
      (attr: any) => asn1.derToOid(attr.value[0].value) === OID_MESSAGE_DIGEST,
    ) as any;
    const signedDigest = messageDigestAttr?.value[1].value[0].value;

    const attrsDer = asn1
      .toDer(asn1.create(asn1.Class.UNIVERSAL, asn1.Type.SET, true, attrs))
      .getBytes();
    const attrsHash = forge.md.sha256
      .create()
      .update(attrsDer)
      .digest()
      .getBytes();
    const signer = certs.find((cert) => {
      try {
        return (cert.publicKey as forge.pki.rsa.PublicKey).verify(
          attrsHash,
          signature,
        );
      } catch {
        return false;
      }
    });

    results.push({
      digestMatches: signedDigest === expectedDigest,
      signatureValid: !!signer,
      coversWholeFile: c + d === pdf.length,
      signerCommonName:
        (signer?.subject.getField('CN')?.value as string) ?? null,
      certificateCount: certs.length,
    });
  }
  return results;
};

/**
 * Decoded /Contents (CMS plus zero padding) of every signature, in file
 * order. The PAdES VRI key is the uppercase hex SHA-1 of these bytes.
 */
export const signatureContentsOf = (pdf: Buffer): Buffer[] => {
  const raw = pdf.toString('latin1');
  return Array.from(
    raw.matchAll(/\/ByteRange\s*\[\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s*\]/g),
  ).map((match) => {
    const [a, b, c] = match.slice(1, 4).map(Number);
    return Buffer.from(raw.slice(a + b + 1, c - 1), 'hex');
  });
};

/** Byte offset of the first occurrence of `needle` (latin1) in the PDF. */
export const indexOfText = (pdf: Buffer, needle: string): number =>
  pdf.indexOf(Buffer.from(needle, 'latin1'));

/** Text drawn on each page (pdf-lib writes standard-font text as <hex> Tj). */
export const extractPageTexts = async (pdf: Buffer): Promise<string[]> => {
  const doc = await PDFDocument.load(pdf);
  return doc.getPages().map((page) => {
    const contents = page.node.lookup(PDFName.of('Contents'));
    const streams =
      contents instanceof PDFArray
        ? contents.asArray().map((ref) => doc.context.lookup(ref))
        : [contents];
    return streams
      .filter(
        (stream): stream is PDFRawStream => stream instanceof PDFRawStream,
      )
      .map((stream) =>
        Buffer.from(decodePDFRawStream(stream).decode()).toString('latin1'),
      )
      .flatMap((content) =>
        Array.from(content.matchAll(/<([0-9A-Fa-f]*)>\s*Tj/g), ([, hex]) =>
          Buffer.from(hex, 'hex').toString('latin1'),
        ),
      )
      .join('\n');
  });
};

// --- Collaborator stubs ----------------------------------------------------

/** ConfigService backed by a plain map (env vars are strings, like in prod). */
export const stubConfig = (values: Record<string, unknown> = {}) =>
  ({
    get: (key: string, defaultValue?: unknown) =>
      key in values ? values[key] : defaultValue,
    getOrThrow: (key: string) => {
      if (!(key in values)) throw new Error(`Missing config ${key}`);
      return values[key];
    },
  }) as unknown as ConfigService;

/** Real catalog-backed I18nService; the DB lookups (locale resolution) are unused. */
export const stubI18n = () =>
  new I18nService(
    defaultMessagesProvider,
    ...(Array(4).fill({}) as [any, any, any, any]),
  );

type HttpReply = Buffer | Error;

/**
 * HttpService stub: the only network boundary of the signing services.
 * Each handler gets the URL and returns the body (or an Error to fail).
 */
export const stubHttp = (
  handlers: {
    get?: (url: string) => HttpReply;
    post?: (url: string, body: Buffer) => HttpReply;
  } = {},
) => {
  const reply = (result: HttpReply) =>
    result instanceof Error
      ? throwError(() => result)
      : of({ data: result, status: 200 });
  const unexpected = (method: string) => (url: string) =>
    new Error(`Unexpected ${method} ${url}`);
  const get = jest.fn((url: string) =>
    reply((handlers.get ?? unexpected('GET'))(url)),
  );
  const post = jest.fn((url: string, body: Buffer) =>
    reply((handlers.post ?? unexpected('POST'))(url, body)),
  );
  return { get, post, service: { get, post } as unknown as HttpService };
};

/** Network error shaped like axios' for an unreachable host. */
export const networkError = (url: string) =>
  Object.assign(new Error(`getaddrinfo ENOTFOUND ${new URL(url).hostname}`), {
    code: 'ENOTFOUND',
  });
