import { createHash } from 'node:crypto';
import * as forge from 'node-forge';
import {
  buildOcspResponse,
  buildP12,
  createCa,
  createSigner,
  issueCertificate,
  issueOcspResponder,
  networkError,
  parseOcspRequest,
  publicKeyBits,
  stubConfig,
  stubHttp,
} from '../../../../../../tests/fixtures/signing';
import { OcspStatus, RevocationReason } from '../types/revocation.types';
import { OcspValidatorService } from './ocsp-validator.service';

/**
 * OCSP against real RFC 6960 responses; only HTTP is stubbed.
 *
 * GOOD must only ever come from a response that is signed by the issuer (or
 * a responder it delegated), names this certificate, is current and echoes
 * our nonce when it has one. Everything else is UNKNOWN (never GOOD), so the
 * orchestrator falls back to the CRL.
 */
describe('OcspValidatorService', () => {
  const OCSP_URL = 'http://ocsp.ac-teste.example';
  const CA_URL = 'http://ac-teste.example/ac.crt';
  const DAY = 24 * 60 * 60 * 1000;
  const signer = createSigner({ ocspUrl: OCSP_URL, caIssuersUrl: CA_URL });

  type ResponseOptions = Parameters<typeof buildOcspResponse>[2];

  /** Responder that answers every request with `options`, echoing the nonce. */
  const respond =
    (options: ResponseOptions = {}, echoNonce = true) =>
    (_url: string, body: Buffer) =>
      buildOcspResponse(signer.ca, signer.leaf, {
        nonce: echoNonce ? parseOcspRequest(body).nonce : undefined,
        ...options,
      });

  const build = (
    post: (url: string, body: Buffer) => Buffer | Error,
    get?: (url: string) => Buffer | Error,
  ) => {
    const http = stubHttp({ post, get });
    return {
      http,
      service: new OcspValidatorService(
        stubConfig({ OCSP_TIMEOUT_MS: 5000 }),
        http.service,
      ),
    };
  };

  const validate = (service: OcspValidatorService, p12 = signer.p12) =>
    service.validateCertificate(p12, signer.password);

  describe('request', () => {
    it('POSTs an RFC 6960 request for this certificate to the AIA responder', async () => {
      const { service, http } = build(respond());

      const result = await validate(service);

      expect(http.post).toHaveBeenCalledTimes(1);
      const [url, body, options] = http.post.mock.calls[0] as unknown as [
        string,
        Buffer,
        { headers: Record<string, string> },
      ];
      expect(url).toBe(OCSP_URL);
      expect(options.headers['Content-Type']).toBe('application/ocsp-request');

      const sha1 = (data: Buffer) => createHash('sha1').update(data).digest();
      const issuerName = Buffer.from(
        forge.asn1
          .toDer(forge.pki.distinguishedNameToAsn1(signer.ca.cert.subject))
          .getBytes(),
        'binary',
      );
      expect(parseOcspRequest(body)).toEqual({
        requestCount: 1,
        hashAlgorithm: forge.pki.oids.sha1,
        issuerNameHash: sha1(issuerName),
        // Hash of the key BIT STRING value, not of the whole SPKI.
        issuerKeyHash: sha1(publicKeyBits(signer.ca)),
        serialNumber: signer.leaf.cert.serialNumber,
        nonce: expect.any(Buffer),
      });
      expect(result.responderUrl).toBe(OCSP_URL);
      expect(result.rawData.length).toBeGreaterThan(0); // kept for LTV
    });

    it('sends a fresh nonce with every request', async () => {
      const { service, http } = build(respond());

      await validate(service);
      await validate(service);

      const [first, second] = http.post.mock.calls.map(
        ([, body]) => parseOcspRequest(body as Buffer).nonce,
      );
      expect(first).toHaveLength(16);
      expect(first!.equals(second!)).toBe(false);
    });

    it('asks about the signer certificate when the P12 lists the CA first', async () => {
      const { service, http } = build(respond());

      const result = await validate(
        service,
        buildP12(
          signer.leaf,
          signer.password,
          [],
          [signer.ca.cert, signer.leaf.cert],
        ),
      );

      const body = http.post.mock.calls[0][1] as Buffer;
      expect(parseOcspRequest(body).serialNumber).toBe(
        signer.leaf.cert.serialNumber,
      );
      expect(result.status).toBe(OcspStatus.GOOD);
    });
  });

  describe('verified responses', () => {
    it('reports GOOD for a current response signed by the issuer', async () => {
      const { service } = build(respond());

      const result = await validate(service);

      expect(result).toMatchObject({
        status: OcspStatus.GOOD,
        certificateSerialNumber: signer.leaf.cert.serialNumber,
      });
      expect(result.nextUpdate!.getTime()).toBeGreaterThan(Date.now());
    });

    it('reports REVOKED with the revocation time and reason', async () => {
      const revokedAt = new Date('2026-03-01T10:20:30Z');
      const { service } = build(
        respond({ certStatus: 'revoked', revokedAt, revocationReason: 1 }),
      );

      const result = await validate(service);

      expect(result).toMatchObject({
        status: OcspStatus.REVOKED,
        revocationDate: revokedAt,
        revocationReason: RevocationReason.KEY_COMPROMISE,
      });
    });

    it('reports REVOKED with reason unspecified when the responder gives none', async () => {
      const { service } = build(respond({ certStatus: 'revoked' }));

      const result = await validate(service);

      expect(result).toMatchObject({
        status: OcspStatus.REVOKED,
        revocationReason: RevocationReason.UNSPECIFIED,
      });
    });

    it('reports UNKNOWN when the responder does not know the certificate', async () => {
      const { service } = build(respond({ certStatus: 'unknown' }));

      expect((await validate(service)).status).toBe(OcspStatus.UNKNOWN);
    });

    it('accepts a response signed by a responder the issuer delegated (id-kp-OCSPSigning)', async () => {
      const responder = issueOcspResponder(signer.ca);
      const { service } = build(respond({ signer: responder }));

      expect((await validate(service)).status).toBe(OcspStatus.GOOD);
    });

    it('still reports REVOKED from a delegated responder', async () => {
      const responder = issueOcspResponder(signer.ca);
      const { service } = build(
        respond({ signer: responder, certStatus: 'revoked' }),
      );

      expect((await validate(service)).status).toBe(OcspStatus.REVOKED);
    });

    it('accepts a CertID that uses SHA-256', async () => {
      const { service } = build(respond({ hashAlgorithm: 'sha256' }));

      expect((await validate(service)).status).toBe(OcspStatus.GOOD);
    });

    it('accepts a response without a nonce (pre-produced) while it is current', async () => {
      const { service } = build(respond({}, false));

      expect((await validate(service)).status).toBe(OcspStatus.GOOD);
    });

    it('downloads the issuer from the AIA when the P12 has no chain', async () => {
      const { service, http } = build(respond(), (url) =>
        url === CA_URL ? signer.ca.der : networkError(url),
      );

      const result = await validate(
        service,
        buildP12(signer.leaf, signer.password),
      );

      expect(http.get).toHaveBeenCalledWith(CA_URL, expect.anything());
      expect(result.status).toBe(OcspStatus.GOOD);
    });
  });

  /**
   * Responses that must not be trusted. Each is signed and well formed, and
   * most say "good": reading certStatus alone would accept them.
   */
  describe('responses that cannot be trusted are never GOOD', () => {
    const otherCa = createCa('AC Intrusa');

    it.each<[string, () => ResponseOptions, RegExp]>([
      ['signed by a different CA', () => ({ signer: otherCa }), /not signed/],
      [
        'signed by a responder certificate issued by a different CA',
        () => ({ signer: issueOcspResponder(otherCa) }),
        /not signed/,
      ],
      [
        'signed by an issuer certificate without id-kp-OCSPSigning',
        () => ({
          signer: issueCertificate({
            commonName: 'Sem EKU',
            issuer: signer.ca,
          }),
        }),
        /not signed/,
      ],
      [
        'signed by an expired delegated responder',
        () => ({
          signer: issueOcspResponder(signer.ca, {
            notBefore: new Date(Date.now() - 10 * DAY),
            notAfter: new Date(Date.now() - DAY),
          }),
        }),
        /not signed/,
      ],
      [
        'about another serial number (CertID mismatch)',
        () => ({ serial: '0abcdef0123456' }),
        /does not cover/,
      ],
      [
        'about the same serial from another issuer (CertID mismatch)',
        () => ({ certIdIssuer: otherCa }),
        /does not cover/,
      ],
      [
        'stale (nextUpdate in the past)',
        () => ({
          thisUpdate: new Date(Date.now() - 3 * DAY),
          nextUpdate: new Date(Date.now() - DAY),
        }),
        /stale/,
      ],
      [
        'produced in the future',
        () => ({ thisUpdate: new Date(Date.now() + DAY) }),
        /future/,
      ],
      [
        'old and without nextUpdate or nonce',
        () => ({
          thisUpdate: new Date(Date.now() - 2 * DAY),
          nextUpdate: null,
          nonce: undefined,
        }),
        /stale/,
      ],
      [
        'echoing a different nonce',
        () => ({ nonce: Buffer.alloc(16, 7) }),
        /nonce/,
      ],
    ])('rejects a "good" response %s', async (_, options, reason) => {
      const { service } = build(respond(options()));

      const result = await validate(service);

      expect(result.status).toBe(OcspStatus.UNKNOWN);
      expect(result.failureReason).toMatch(reason);
    });

    it.each(['revoked', 'unknown'] as const)(
      'never reports a %s certificate as good',
      async (certStatus) => {
        const { service } = build(respond({ certStatus }));

        expect((await validate(service)).status).not.toBe(OcspStatus.GOOD);
      },
    );

    it('rejects a response whose signature was tampered with', async () => {
      const { service } = build((url, body) => {
        const response = respond()(url, body);
        // The signature sits right before the end of the response.
        response[response.length - 10] ^= 0xff;
        return response;
      });

      expect((await validate(service)).status).toBe(OcspStatus.UNKNOWN);
    });
  });

  it('returns UNKNOWN for an OCSP error response (e.g. unauthorized)', async () => {
    const { service } = build(() =>
      buildOcspResponse(signer.ca, signer.leaf, { responseStatus: 6 }),
    );

    const result = await validate(service);

    expect(result.status).toBe(OcspStatus.UNKNOWN);
  });

  it('throws when the responder is unreachable', async () => {
    const { service } = build((url) => networkError(url));

    await expect(validate(service)).rejects.toThrow('ENOTFOUND');
  });

  it('throws on a response that is not DER', async () => {
    const { service } = build(() => Buffer.from('<html>erro</html>'));

    await expect(validate(service)).rejects.toThrow();
  });

  it('returns UNKNOWN without calling the network when the certificate has no OCSP URL', async () => {
    const plain = createSigner();
    const { service, http } = build(() => Buffer.alloc(0));

    const result = await service.validateCertificate(plain.p12, plain.password);

    expect(result.status).toBe(OcspStatus.UNKNOWN);
    expect(http.post).not.toHaveBeenCalled();
  });

  it('returns UNKNOWN without querying the responder when the issuer cannot be found', async () => {
    const { service, http } = build(respond(), (url) => networkError(url));

    const result = await validate(
      service,
      buildP12(signer.leaf, signer.password),
    );

    expect(result.status).toBe(OcspStatus.UNKNOWN);
    expect(http.post).not.toHaveBeenCalled();
  });

  it('does not accept a downloaded "issuer" that did not sign the certificate', async () => {
    const impostor = createCa('AC Teste Doc Era'); // same name, other key
    const { service, http } = build(
      (url, body) =>
        buildOcspResponse(impostor, signer.leaf, {
          nonce: parseOcspRequest(body).nonce,
        }),
      () => impostor.der,
    );

    const result = await validate(
      service,
      buildP12(signer.leaf, signer.password),
    );

    expect(result.status).toBe(OcspStatus.UNKNOWN);
    expect(http.post).not.toHaveBeenCalled();
  });
});
