import {
  buildCrl,
  createSigner,
  issueCertificate,
  buildP12,
  networkError,
  stubConfig,
  stubHttp,
  toPem,
} from '../../../../../../tests/fixtures/signing';
import { CrlCacheService } from './crl-cache.service';
import { CrlValidatorService } from './crl-validator.service';

/**
 * CRL check against real, CA-signed CRLs; only the download is stubbed.
 */
describe('CrlValidatorService', () => {
  const CRL_URL = 'http://crl.ac-teste.example/lcr-ac.crl';
  const signer = createSigner({ crlUrl: CRL_URL });
  const serial = signer.leaf.cert.serialNumber;

  const build = (
    get: (url: string) => Buffer | Error,
    config: Record<string, unknown> = {},
  ) => {
    const http = stubHttp({ get });
    const configService = stubConfig({ CRL_CACHE_ENABLED: 'false', ...config });
    return {
      http,
      service: new CrlValidatorService(
        configService,
        http.service,
        new CrlCacheService(configService),
      ),
    };
  };

  it('reports a certificate that is not on the CRL as valid', async () => {
    const crl = buildCrl(signer.ca, {
      revoked: [{ serial: '0abcdef0123456' }],
    });
    const { service, http } = build(() => crl);

    const result = await service.validateCertificate(
      signer.p12,
      signer.password,
    );

    expect(http.get).toHaveBeenCalledWith(CRL_URL, expect.anything());
    expect(result).toMatchObject({
      isRevoked: false,
      crlUrl: CRL_URL,
      certificateSerialNumber: serial,
      rawData: crl, // embedded in the PDF for LTV
    });
    expect(result.nextUpdate.getTime()).toBeGreaterThan(Date.now());
  });

  it('reports a listed certificate as revoked, with the revocation date', async () => {
    const revokedAt = new Date('2026-03-01T10:20:30Z');
    const { service } = build(() =>
      buildCrl(signer.ca, {
        revoked: [
          { serial: '0abcdef0123456' },
          { serial, date: revokedAt },
          { serial: '0fedcba9876543' },
        ],
      }),
    );

    const result = await service.validateCertificate(
      signer.p12,
      signer.password,
    );

    expect(result.isRevoked).toBe(true);
    expect(result.revocationDate).toEqual(revokedAt);
  });

  it('checks the signer certificate, not the CA, when the P12 lists the CA first', async () => {
    const { service } = build(() =>
      buildCrl(signer.ca, { revoked: [{ serial }] }),
    );

    const result = await service.validateCertificate(
      buildP12(signer.leaf, 'x', [], [signer.ca.cert, signer.leaf.cert]),
      'x',
    );

    expect(result).toMatchObject({
      isRevoked: true,
      certificateSerialNumber: serial,
    });
  });

  it('accepts a PEM-encoded CRL', async () => {
    const { service } = build(() =>
      toPem(buildCrl(signer.ca, { revoked: [{ serial }] }), 'X509 CRL'),
    );

    const result = await service.validateCertificate(
      signer.p12,
      signer.password,
    );

    expect(result.isRevoked).toBe(true);
  });

  it('accepts a CRL with no revoked certificates and no nextUpdate', async () => {
    const { service } = build(() => buildCrl(signer.ca, { nextUpdate: null }));

    const result = await service.validateCertificate(
      signer.p12,
      signer.password,
    );

    expect(result.isRevoked).toBe(false);
    // Defaults to 24h so the cache entry still expires.
    expect(result.nextUpdate.getTime()).toBeGreaterThan(Date.now());
  });

  it('tries the next distribution point when the first one is unreachable', async () => {
    const backupUrl = 'http://crl2.ac-teste.example/lcr-ac.crl';
    const ca = signer.ca;
    const leaf = issueCertificate({
      commonName: 'DOIS CDPS',
      issuer: ca,
      crlUrl: CRL_URL,
    });
    // Two URIs in the distribution point, as ICP-Brasil ACs publish.
    leaf.cert.setExtensions([
      {
        name: 'cRLDistributionPoints',
        altNames: [
          { type: 6, value: CRL_URL },
          { type: 6, value: backupUrl },
        ],
      },
    ]);
    leaf.cert.sign(ca.keys.privateKey);
    const p12 = buildP12(leaf, 'x', [ca]);
    const { service, http } = build((url) =>
      url === CRL_URL ? networkError(url) : buildCrl(ca),
    );

    const result = await service.validateCertificate(p12, 'x');

    expect(http.get.mock.calls.map(([url]) => url)).toEqual([
      CRL_URL,
      backupUrl,
    ]);
    expect(result).toMatchObject({ isRevoked: false, crlUrl: backupUrl });
  });

  it('fails when every distribution point is unreachable', async () => {
    const { service } = build((url) => networkError(url));

    await expect(
      service.validateCertificate(signer.p12, signer.password),
    ).rejects.toThrow('All CRL validations failed');
  });

  it('fails on a malformed CRL instead of treating the certificate as valid', async () => {
    const { service } = build(() =>
      Buffer.from('<html>502 Bad Gateway</html>'),
    );

    await expect(
      service.validateCertificate(signer.p12, signer.password),
    ).rejects.toThrow('All CRL validations failed');
  });

  it('fails when the certificate has no CRL distribution point', async () => {
    const plain = createSigner();
    const { service, http } = build(() => buildCrl(plain.ca));

    await expect(
      service.validateCertificate(plain.p12, plain.password),
    ).rejects.toThrow('No CRL distribution points found');
    expect(http.get).not.toHaveBeenCalled();
  });

  describe('cache', () => {
    it('downloads a CRL once while it is still current', async () => {
      const { service, http } = build(() => buildCrl(signer.ca), {
        CRL_CACHE_ENABLED: 'true',
      });

      await service.validateCertificate(signer.p12, signer.password);
      const second = await service.validateCertificate(
        signer.p12,
        signer.password,
      );

      expect(http.get).toHaveBeenCalledTimes(1);
      expect(second.isRevoked).toBe(false);
    });

    it('downloads again once the cached CRL is past nextUpdate', async () => {
      const responses = [
        buildCrl(signer.ca, { nextUpdate: new Date(Date.now() - 1000) }),
        buildCrl(signer.ca, { revoked: [{ serial }] }),
      ];
      const { service, http } = build(() => responses.shift()!, {
        CRL_CACHE_ENABLED: 'true',
      });

      const first = await service.validateCertificate(
        signer.p12,
        signer.password,
      );
      const second = await service.validateCertificate(
        signer.p12,
        signer.password,
      );

      expect(http.get).toHaveBeenCalledTimes(2);
      expect(first.isRevoked).toBe(false);
      expect(second.isRevoked).toBe(true);
    });

    it('does not cache when CRL_CACHE_ENABLED is "false"', async () => {
      const { service, http } = build(() => buildCrl(signer.ca), {
        CRL_CACHE_ENABLED: 'false',
      });

      await service.validateCertificate(signer.p12, signer.password);
      await service.validateCertificate(signer.p12, signer.password);

      expect(http.get).toHaveBeenCalledTimes(2);
    });
  });
});
