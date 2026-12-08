/**
 * Prepares request data for the audit log: drops secrets (passwords, codes,
 * tokens, card data, signature images) and trims anything bulky, so the log
 * keeps what was changed without becoming a copy of sensitive input.
 */
const SECRET_KEY =
  /pass(word)?|secret|token|^code$|accessCode|otp|pin$|cvc|cvv|card|iban|privateKey|pfx|p12|certificate(Data|File)?$|signatureData|drawData|imageData|base64|selfie|documentPhoto|authorization|cookie/i;

const MAX_STRING = 500;
const MAX_ARRAY = 50;
const MAX_DEPTH = 4;

export const REDACTED = '[omitido]';

export function redact(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    if (value.startsWith('data:')) return REDACTED; // inline files / images
    return value.length > MAX_STRING ? `${value.slice(0, MAX_STRING)}…` : value;
  }
  if (typeof value !== 'object') return value;
  if (depth >= MAX_DEPTH) return '[…]';
  if (Buffer.isBuffer(value)) return REDACTED;
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) {
    const items = value.slice(0, MAX_ARRAY).map((v) => redact(v, depth + 1));
    return value.length > MAX_ARRAY
      ? [...items, `… +${value.length - MAX_ARRAY}`]
      : items;
  }
  const out: Record<string, unknown> = {};
  for (const [key, v] of Object.entries(value as Record<string, unknown>)) {
    out[key] = SECRET_KEY.test(key) ? REDACTED : redact(v, depth + 1);
  }
  return out;
}
