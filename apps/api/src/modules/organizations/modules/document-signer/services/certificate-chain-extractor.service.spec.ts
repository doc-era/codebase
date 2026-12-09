import {
  buildP12,
  createCa,
  issueCertificate,
  networkError,
  stubConfig,
  stubHttp,
  toPem,
} from '../../../../../../tests/fixtures/signing';
import { CertificateChainExtractorService } from './certificate-chain-extractor.service';

/**
 * The chain extracted here is what gets embedded in the PDF for long-term
 * validation (PAdES-LTV); a wrong or missing certificate makes the signature
 * unverifiable once the CA is offline.
 */
describe('CertificateChainExtractorService', () => {
  const ROOT_URL = 'http://ac.example.test/raiz.crt';
  const ICP_ROOT_URL = 'http://acraiz.example.test/ICP-Brasil.crt';
  const password = 'senha';

  // Root → intermediate → signer. Like ICP-Brasil ACs, the intermediate's
  // AIA lists an OCSP responder before the issuer (root) certificate URL.
  const root = createCa('AC Raiz Teste');
  const intermediate = issueCertificate({
    commonName: 'AC Intermediaria Teste',
    isCa: true,
    issuer: root,
    ocspUrl: 'http://ocsp.ac.example.test',
    caIssuersUrl: ROOT_URL,
  });
  const leaf = issueCertificate({
    commonName: 'FULANO:12345678901',
    issuer: intermediate,
  });
  const p12 = buildP12(leaf, password, [intermediate]);

  const build = (config: Record<string, unknown>, http = stubHttp()) => ({
    http,
    service: new CertificateChainExtractorService(
      stubConfig(config),
      http.service,
    ),
  });

  it('returns the signer and the intermediates from the P12, in DER', async () => {
    const { service, http } = build({ DOWNLOAD_ROOT_CERTIFICATES: 'false' });

    const chain = await service.extractChain(p12, password);

    expect(chain.endEntityCert).toEqual(leaf.der);
    expect(chain.intermediateCerts).toEqual([intermediate.der]);
    expect(chain.rootCert).toBeUndefined();
    expect(http.get).not.toHaveBeenCalled();
  });

  it('picks the signer by its private key when the P12 lists the CA first', async () => {
    const { service } = build({ DOWNLOAD_ROOT_CERTIFICATES: 'false' });

    const chain = await service.extractChain(
      buildP12(leaf, password, [], [intermediate.cert, leaf.cert]),
      password,
    );

    expect(chain.endEntityCert).toEqual(leaf.der);
    expect(chain.intermediateCerts).toEqual([intermediate.der]);
  });

  it('downloads the root from the AIA caIssuers URL of the last certificate (DER)', async () => {
    const { service, http } = build(
      { DOWNLOAD_ROOT_CERTIFICATES: 'true' },
      stubHttp({ get: () => root.der }),
    );

    const chain = await service.extractChain(p12, password);

    expect(http.get).toHaveBeenCalledTimes(1);
    expect(http.get).toHaveBeenCalledWith(ROOT_URL, expect.anything());
    expect(chain.rootCert).toEqual(root.der);
  });

  it('converts a PEM root certificate to DER', async () => {
    const { service } = build(
      { DOWNLOAD_ROOT_CERTIFICATES: 'true' },
      stubHttp({ get: () => toPem(root.der, 'CERTIFICATE') }),
    );

    const chain = await service.extractChain(p12, password);

    expect(chain.rootCert).toEqual(root.der);
  });

  it('falls back to the configured ICP-Brasil root URL when there is no AIA', async () => {
    const ca = createCa();
    const signer = issueCertificate({ commonName: 'SEM AIA', issuer: ca });
    const { service, http } = build(
      {
        DOWNLOAD_ROOT_CERTIFICATES: 'true',
        ICP_BRASIL_ROOT_CERT_URL: ICP_ROOT_URL,
      },
      stubHttp({ get: () => root.der }),
    );

    const chain = await service.extractChain(
      buildP12(signer, password, [ca]),
      password,
    );

    expect(http.get).toHaveBeenCalledWith(ICP_ROOT_URL, expect.anything());
    expect(chain.rootCert).toEqual(root.der);
  });

  it('still returns the chain when the root cannot be downloaded', async () => {
    const { service } = build(
      { DOWNLOAD_ROOT_CERTIFICATES: 'true' },
      stubHttp({ get: (url) => networkError(url) }),
    );

    const chain = await service.extractChain(p12, password);

    expect(chain.endEntityCert).toEqual(leaf.der);
    expect(chain.intermediateCerts).toEqual([intermediate.der]);
    expect(chain.rootCert).toBeUndefined();
  });

  it('treats DOWNLOAD_ROOT_CERTIFICATES="false" as off (env vars are strings)', async () => {
    const { service, http } = build({
      DOWNLOAD_ROOT_CERTIFICATES: 'false',
      ICP_BRASIL_ROOT_CERT_URL: ICP_ROOT_URL,
    });

    await service.extractChain(p12, password);

    expect(http.get).not.toHaveBeenCalled();
  });

  it('rejects a wrong password', async () => {
    const { service } = build({ DOWNLOAD_ROOT_CERTIFICATES: 'false' });

    await expect(service.extractChain(p12, 'errada')).rejects.toThrow(
      /Invalid password/i,
    );
  });

  it('rejects a P12 without certificates', async () => {
    const { service } = build({ DOWNLOAD_ROOT_CERTIFICATES: 'false' });
    const keyOnly = buildP12(leaf, password, [], []);

    await expect(service.extractChain(keyOnly, password)).rejects.toThrow(
      'No certificate found in P12',
    );
  });
});
