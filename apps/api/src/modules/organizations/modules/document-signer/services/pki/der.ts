import * as forge from 'node-forge';

/**
 * Minimal DER reader for the revocation structures (OCSP responses, CRLs).
 *
 * node-forge's ASN.1 parser re-encodes on output, but signature checks need
 * the exact bytes that were signed, so this keeps every node as a slice of
 * the original buffer.
 */
export type DerNode = {
  /** Full identifier octet (class + constructed bit + tag number). */
  tag: number;
  constructed: boolean;
  /** The whole TLV, exactly as received. */
  raw: Buffer;
  /** The value octets. */
  content: Buffer;
};

export const TAG = {
  BOOLEAN: 0x01,
  INTEGER: 0x02,
  BIT_STRING: 0x03,
  OCTET_STRING: 0x04,
  NULL: 0x05,
  OID: 0x06,
  ENUMERATED: 0x0a,
  UTC_TIME: 0x17,
  GENERALIZED_TIME: 0x18,
  SEQUENCE: 0x30,
  SET: 0x31,
} as const;

/** Context-specific tag [n], constructed or primitive. */
export const contextTag = (n: number, constructed: boolean) =>
  0x80 | (constructed ? 0x20 : 0) | n;

const readNode = (buffer: Buffer, offset: number): DerNode => {
  if (offset + 2 > buffer.length) throw new Error('Truncated DER');
  const tag = buffer[offset];
  if ((tag & 0x1f) === 0x1f) {
    throw new Error('DER high tag numbers are not supported');
  }
  let position = offset + 1;
  let length = buffer[position++];
  if (length & 0x80) {
    const octets = length & 0x7f;
    if (octets === 0 || octets > 4) throw new Error('Invalid DER length');
    if (position + octets > buffer.length) throw new Error('Truncated DER');
    length = 0;
    for (let i = 0; i < octets; i++) length = length * 256 + buffer[position++];
  }
  const end = position + length;
  if (end > buffer.length) throw new Error('Truncated DER');
  return {
    tag,
    constructed: (tag & 0x20) !== 0,
    raw: buffer.subarray(offset, end),
    content: buffer.subarray(position, end),
  };
};

/** Parses a buffer that must hold exactly one DER element. */
export const parseDer = (buffer: Buffer): DerNode => {
  const node = readNode(buffer, 0);
  if (node.raw.length !== buffer.length) {
    throw new Error('Unexpected bytes after DER element');
  }
  return node;
};

export const childrenOf = (node: DerNode): DerNode[] => {
  if (!node.constructed) throw new Error('DER element is not constructed');
  const children: DerNode[] = [];
  let offset = 0;
  while (offset < node.content.length) {
    const child = readNode(node.content, offset);
    children.push(child);
    offset += child.raw.length;
  }
  return children;
};

export const expectTag = (node: DerNode | undefined, tag: number): DerNode => {
  if (!node || node.tag !== tag) {
    throw new Error(
      `Expected DER tag 0x${tag.toString(16)}, got ${
        node ? `0x${node.tag.toString(16)}` : 'nothing'
      }`,
    );
  }
  return node;
};

export const readOid = (node: DerNode): string =>
  forge.asn1.derToOid(
    forge.util.createBuffer(
      expectTag(node, TAG.OID).content.toString('binary'),
    ),
  );

/** INTEGER as lowercase hex without leading zero octets. */
export const readIntegerHex = (node: DerNode): string =>
  normalizeSerial(expectTag(node, TAG.INTEGER).content.toString('hex'));

export const normalizeSerial = (hex: string): string =>
  hex.toLowerCase().replace(/^(00)+(?=[0-9a-f])/, '') || '00';

/** BIT STRING value, which must use whole octets (signatures, keys). */
export const readBitStringBytes = (node: DerNode): Buffer => {
  const content = expectTag(node, TAG.BIT_STRING).content;
  if (content.length === 0 || content[0] !== 0) {
    throw new Error('BIT STRING with unused bits');
  }
  return content.subarray(1);
};

const TIME_RE = /^(\d{2}|\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(?:\.\d+)?Z$/;

/** UTCTime or GeneralizedTime (UTC, "Z"); anything else is rejected. */
export const readTime = (node: DerNode): Date => {
  if (node.tag !== TAG.UTC_TIME && node.tag !== TAG.GENERALIZED_TIME) {
    throw new Error('Expected a DER time');
  }
  const text = node.content.toString('latin1');
  const match = TIME_RE.exec(text);
  const yearDigits = node.tag === TAG.UTC_TIME ? 2 : 4;
  if (!match || match[1].length !== yearDigits) {
    throw new Error(`Invalid DER time: ${text}`);
  }
  let year = Number(match[1]);
  if (yearDigits === 2) year += year < 50 ? 2000 : 1900;
  const [month, day, hour, minute, second] = match.slice(2, 7).map(Number);
  return new Date(Date.UTC(year, month - 1, day, hour, minute, second));
};

export type DerExtension = { oid: string; critical: boolean; value: Buffer };

/** Extensions ::= SEQUENCE OF Extension { extnID, critical, extnValue }. */
export const readExtensions = (node: DerNode): DerExtension[] =>
  childrenOf(expectTag(node, TAG.SEQUENCE)).map((extension) => {
    const fields = childrenOf(expectTag(extension, TAG.SEQUENCE));
    const critical =
      fields.length === 3 && expectTag(fields[1], TAG.BOOLEAN).content[0] !== 0;
    return {
      oid: readOid(fields[0]),
      critical,
      value: expectTag(fields[fields.length - 1], TAG.OCTET_STRING).content,
    };
  });

/** Every URI GeneralName ([6] IA5String) anywhere under `node`. */
export const collectUris = (node: DerNode, out: string[] = []): string[] => {
  if (node.tag === contextTag(6, false)) {
    out.push(node.content.toString('latin1'));
  } else if (node.constructed) {
    childrenOf(node).forEach((child) => collectUris(child, out));
  }
  return out;
};
