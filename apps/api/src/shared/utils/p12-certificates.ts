import * as forge from 'node-forge';

export type P12Certificates = {
  /** The certificate whose public key matches the P12 private key. */
  signer: forge.pki.Certificate;
  /** Every other certificate in the P12 (chain), in bag order. */
  others: forge.pki.Certificate[];
};

const isCa = (cert: forge.pki.Certificate): boolean =>
  (cert.getExtension('basicConstraints') as { cA?: boolean } | null)?.cA ===
  true;

const sameRsaKey = (
  cert: forge.pki.Certificate,
  key: forge.pki.rsa.PrivateKey,
): boolean => {
  const publicKey = cert.publicKey as forge.pki.rsa.PublicKey;
  return (
    !!publicKey?.n &&
    !!key?.n &&
    publicKey.n.equals(key.n) &&
    publicKey.e.equals(key.e)
  );
};

/**
 * Splits a parsed P12 into the signer certificate and the rest of the chain.
 *
 * Bag order is not reliable: some exporters list the CA before the user's
 * certificate. The signer is the certificate that matches the private key
 * (what @signpdf/signer-p12 signs with); without a usable key, the first
 * non-CA certificate, and only then the first one.
 */
export const getP12Certificates = (
  p12: forge.pkcs12.Pkcs12Pfx,
): P12Certificates => {
  const certificates = (
    p12.getBags({ bagType: forge.pki.oids.certBag })[forge.pki.oids.certBag] ??
    []
  )
    .map((bag) => bag.cert)
    .filter((cert): cert is forge.pki.Certificate => !!cert);

  if (certificates.length === 0) {
    throw new Error('No certificate found in P12');
  }

  const keys = [forge.pki.oids.pkcs8ShroudedKeyBag, forge.pki.oids.keyBag]
    .flatMap((bagType) => p12.getBags({ bagType })[bagType] ?? [])
    .map((bag) => bag.key as forge.pki.rsa.PrivateKey | undefined)
    .filter((key): key is forge.pki.rsa.PrivateKey => !!key);

  const signer =
    certificates.find((cert) => keys.some((key) => sameRsaKey(cert, key))) ??
    certificates.find((cert) => !isCa(cert)) ??
    certificates[0];

  return {
    signer,
    others: certificates.filter((cert) => cert !== signer),
  };
};
