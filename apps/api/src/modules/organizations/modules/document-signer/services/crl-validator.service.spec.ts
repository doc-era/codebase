import { Logger } from '@nestjs/common';
import {
  buildCrl,
  createCa,
  createSigner,
  issueCertificate,
  buildP12,
  networkError,
  stubConfig,
  stubHttp,
  toPem,
} from '../../../../../../tests/fixtures/signing';
import { RevocationReason } from '../types/revocation.types';
import { CrlCacheService } from './crl-cache.service';
import { CrlValidatorService } from './crl-validator.service';

/**
 * CRL check against real, CA-signed CRLs; only the download is stubbed.
 */
describe('CrlValidatorService', () => {
  const CRL_URL = 'http://crl.ac-teste.example/lcr-ac.crl';
  const CA_URL = 'http://ac-teste.example/ac.crt';
  const DAY = 24 * 60 * 60 * 1000;
  const signer = createSigner({ crlUrl: CRL_URL, caIssuersUrl: CA_URL });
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

  it('reads the revocation reason from the CRL entry', async () => {
    const { service } = build(() =>
      buildCrl(signer.ca, { revoked: [{ serial, reason: 1 }] }),
    );

    const result = await service.validateCertificate(
      signer.p12,
      signer.password,
    );

    expect(result.revocationReason).toBe(RevocationReason.KEY_COMPROMISE);
  });

  it('keeps the CRL as DER for LTV even when it was published as PEM', async () => {
    const der = buildCrl(signer.ca);
    const { service } = build(() => toPem(der, 'X509 CRL'));

    const result = await service.validateCertificate(
      signer.p12,
      signer.password,
    );

    expect(result.rawData).toEqual(der);
  });

  it('accepts a CRL whose issuing distribution point is the one in the certificate', async () => {
    const { service } = build(() =>
      buildCrl(signer.ca, { distributionPointUrls: [CRL_URL] }),
    );

    const result = await service.validateCertificate(
      signer.p12,
      signer.password,
    );

    expect(result.isRevoked).toBe(false);
  });

  it('downloads the issuer from the AIA to verify the CRL when the P12 has no chain', async () => {
    const { service, http } = build((url) =>
      url === CA_URL
        ? signer.ca.der
        : buildCrl(signer.ca, { revoked: [{ serial }] }),
    );

    const result = await service.validateCertificate(
      buildP12(signer.leaf, 'x'),
      'x',
    );

    expect(http.get).toHaveBeenCalledWith(CA_URL, expect.anything());
    expect(result.isRevoked).toBe(true);
  });

  /**
   * CRLs that must not be trusted. None lists the certificate, so the old
   * code reported it as "not revoked" from each of them.
   */
  describe('CRLs that cannot be trusted never mean "not revoked"', () => {
    const otherCa = createCa('AC Intrusa');
    let warn: jest.SpyInstance;

    beforeEach(() => {
      warn = jest.spyOn(Logger.prototype, 'warn');
    });
    afterEach(() => warn.mockRestore());

    it.each<[string, () => Buffer, RegExp]>([
      [
        'signed by another CA under our CA name',
        () => buildCrl(signer.ca, { signer: otherCa }),
        /signature does not verify/,
      ],
      ['issued and signed by another CA', () => buildCrl(otherCa), /signature/],
      [
        "signed by our CA's key under another issuer name",
        () => buildCrl(signer.ca, { issuerName: otherCa }),
        /issuer does not match/,
      ],
      [
        'expired (nextUpdate in the past)',
        () =>
          buildCrl(signer.ca, {
            thisUpdate: new Date(Date.now() - 10 * DAY),
            nextUpdate: new Date(Date.now() - DAY),
          }),
        /expired/,
      ],
      [
        'old and without nextUpdate',
        () =>
          buildCrl(signer.ca, {
            thisUpdate: new Date(Date.now() - 3 * DAY),
            nextUpdate: null,
          }),
        /expired/,
      ],
      [
        'issued in the future',
        () => buildCrl(signer.ca, { thisUpdate: new Date(Date.now() + DAY) }),
        /future/,
      ],
      [
        'published for another distribution point',
        () =>
          buildCrl(signer.ca, {
            distributionPointUrls: ['http://crl.ac-teste.example/outra.crl'],
          }),
        /distribution point/,
      ],
      [
        'only for CA certificates',
        () => buildCrl(signer.ca, { onlyContainsCaCerts: true }),
        /end-entity/,
      ],
      ['a delta CRL', () => buildCrl(signer.ca, { delta: true }), /Delta/],
      [
        'tampered with after signing',
        () => {
          const crl = buildCrl(signer.ca, {
            revoked: [{ serial: '0abcdef0123456' }],
          });
          // Flip a bit of the listed serial number, inside tbsCertList.
          crl[crl.indexOf(Buffer.from('0abcdef0123456', 'hex'))] ^= 0x01;
          return crl;
        },
        /signature does not verify/,
      ],
    ])('rejects a CRL %s', async (_, crl, reason) => {
      const { service } = build(crl);

      await expect(
        service.validateCertificate(signer.p12, signer.password),
      ).rejects.toThrow('All CRL validations failed');
      expect(
        warn.mock.calls.some(([message]) => reason.test(String(message))),
      ).toBe(true);
    });

    it('fails instead of trusting a CRL when the issuer certificate is not available', async () => {
      const { service, http } = build((url) =>
        url === CA_URL ? networkError(url) : buildCrl(signer.ca),
      );

      await expect(
        service.validateCertificate(buildP12(signer.leaf, 'x'), 'x'),
      ).rejects.toThrow('Issuer certificate not found');
      expect(http.get).not.toHaveBeenCalledWith(CRL_URL, expect.anything());
    });

    it('does not accept a downloaded "issuer" that did not sign the certificate', async () => {
      const impostor = createCa('AC Teste Doc Era'); // same name, other key
      const { service } = build((url) =>
        url === CA_URL ? impostor.der : buildCrl(impostor),
      );

      await expect(
        service.validateCertificate(buildP12(signer.leaf, 'x'), 'x'),
      ).rejects.toThrow('Issuer certificate not found');
    });

    it('moves on to the next distribution point when the first CRL is not trusted', async () => {
      const backupUrl = 'http://crl2.ac-teste.example/lcr-ac.crl';
      const leaf = issueCertificate({
        commonName: 'DOIS CDPS',
        issuer: signer.ca,
      });
      leaf.cert.setExtensions([
        {
          name: 'cRLDistributionPoints',
          altNames: [
            { type: 6, value: CRL_URL },
            { type: 6, value: backupUrl },
          ],
        },
      ]);
      leaf.cert.sign(signer.ca.keys.privateKey);
      const { service } = build((url) =>
        url === CRL_URL
          ? buildCrl(signer.ca, { signer: otherCa })
          : buildCrl(signer.ca, {
              revoked: [{ serial: leaf.cert.serialNumber }],
            }),
      );

      const result = await service.validateCertificate(
        buildP12(leaf, 'x', [signer.ca]),
        'x',
      );

      expect(result).toMatchObject({ isRevoked: true, crlUrl: backupUrl });
    });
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
      jest.useFakeTimers({
        now: Date.now(),
        doNotFake: [
          'nextTick',
          'queueMicrotask',
          'setImmediate',
          'setTimeout',
          'setInterval',
        ],
      });
      try {
        let downloads = 0;
        const { service, http } = build(
          () =>
            ++downloads === 1
              ? buildCrl(signer.ca, {
                  nextUpdate: new Date(Date.now() + 60 * 60 * 1000),
                })
              : buildCrl(signer.ca, { revoked: [{ serial }] }),
          { CRL_CACHE_ENABLED: 'true' },
        );

        const first = await service.validateCertificate(
          signer.p12,
          signer.password,
        );
        jest.setSystemTime(Date.now() + 2 * 60 * 60 * 1000);
        const second = await service.validateCertificate(
          signer.p12,
          signer.password,
        );

        expect(http.get).toHaveBeenCalledTimes(2);
        expect(first.isRevoked).toBe(false);
        expect(second.isRevoked).toBe(true);
      } finally {
        jest.useRealTimers();
      }
    });

    it('does not cache a CRL it could not verify', async () => {
      const responses = [
        buildCrl(signer.ca, { signer: createCa() }),
        buildCrl(signer.ca, { revoked: [{ serial }] }),
      ];
      const { service, http } = build(() => responses.shift()!, {
        CRL_CACHE_ENABLED: 'true',
      });

      await expect(
        service.validateCertificate(signer.p12, signer.password),
      ).rejects.toThrow();
      const second = await service.validateCertificate(
        signer.p12,
        signer.password,
      );

      expect(http.get).toHaveBeenCalledTimes(2);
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
