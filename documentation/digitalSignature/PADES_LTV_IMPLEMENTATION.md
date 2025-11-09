# Implementação Técnica: PAdES-LTV

## Visão Geral

Este documento detalha a implementação técnica do suporte a **PAdES-LTV (Long Term Validation)** no sistema de assinatura digital, conforme especificação **ETSI TS 102 778-4**.

## Arquitetura

### Componentes Principais

```
┌─────────────────────────────────────────────────────────┐
│ GenerateSignedDocumentUseCase                           │
│ Orquestra o fluxo completo de assinatura               │
└─────────────────────────────────────────────────────────┘
                         │
                         ├──> PdfDigitalSignatureService
                         │    ├──> CertificateRevocationCheckerService
                         │    │    ├──> OcspValidatorService
                         │    │    └──> CrlValidatorService
                         │    └──> CertificateChainExtractorService
                         │         └──> HttpService (download root certs)
                         │
                         └──> PadesLtvService
                              └──> pdf-lib (manipulação DSS)
```

### Fluxo de Dados

```
1. Assinatura Individual
   ├──> Validar Revogação (OCSP/CRL)
   ├──> Extrair Cadeia de Certificados
   ├──> Assinar PDF
   └──> Coletar LTVData {
        ├─> CertificateChain
        ├─> RevocationStatus
        └─> SignatureFieldName
        }

2. Após Todas Assinaturas
   ├──> Agregar LTVData[]
   ├──> Aplicar PadesLtvService
   └──> PDF com DSS embedado
```

## Estrutura do DSS (Document Security Store)

### Especificação ETSI

Conforme ETSI TS 102 778-4, o DSS é adicionado ao catálogo do PDF:

```pdf
Catalog
  /Type /Catalog
  /Pages ...
  /DSS <<
    /Certs [ stream1 stream2 ... ]
    /OCSPs [ stream3 stream4 ... ]
    /CRLs [ stream5 stream6 ... ]
    /VRI <<
      /F3A2B1C... <<
        /Cert [ 0 1 2 ]
        /OCSP [ 0 ]
        /TU (D:20241108103000Z)
      >>
      /D4E5F6G... <<
        /Cert [ 0 1 3 ]
        /CRL [ 0 ]
        /TU (D:20241108104500Z)
      >>
    >>
  >>
```

### Campos do DSS

| Campo    | Tipo             | Descrição                                     |
| -------- | ---------------- | --------------------------------------------- |
| `/Certs` | Array de Streams | Certificados em formato DER                   |
| `/OCSPs` | Array de Streams | Respostas OCSP em formato DER                 |
| `/CRLs`  | Array de Streams | CRLs em formato DER                           |
| `/VRI`   | Dictionary       | Validation Related Information por assinatura |

### Campos do VRI

| Campo   | Tipo              | Descrição                              |
| ------- | ----------------- | -------------------------------------- |
| Chave   | Name              | Hash SHA-1 do signature field name     |
| `/Cert` | Array de Integers | Índices dos certificados em `/Certs`   |
| `/OCSP` | Array de Integers | Índices das respostas OCSP em `/OCSPs` |
| `/CRL`  | Array de Integers | Índices das CRLs em `/CRLs`            |
| `/TU`   | String            | Time of Update (formato PDF date)      |

## Implementação por Serviço

### 1. CertificateChainExtractorService

**Responsabilidade**: Extrair cadeia completa de certificados do P12

**Métodos Principais**:

```typescript
// Extrai todos certificados do P12 em formato DER
async extractChain(p12Buffer: Buffer, password: string): Promise<CertificateChain>

// Baixa certificado raiz via HTTP
async downloadRootCertificate(issuerUrl: string): Promise<Buffer>

// Extrai URLs de AIA do certificado
extractAIAUrls(cert: forge.pki.Certificate): string[]
```

**Fluxo**:

1. Parse P12 usando `node-forge`
2. Primeiro certificado = end entity (signatário)
3. Demais certificados = intermediários
4. Converte todos para DER
5. Tenta baixar raiz via AIA ou URL configurada
6. Retorna `CertificateChain`

**Formato DER**:

```typescript
const certAsn1 = forge.pki.certificateToAsn1(cert);
const certDer = forge.asn1.toDer(certAsn1);
const certBuffer = Buffer.from(certDer.getBytes(), "binary");
```

### 2. PadesLtvService

**Responsabilidade**: Adicionar DSS ao PDF usando Incremental Save

**Biblioteca Utilizada**: `pdf-lib-incremental-save` (fork de `pdf-lib` com suporte a incremental save)

**Métodos Principais**:

```typescript
// Adiciona informações LTV ao PDF usando incremental save
async addLtvToPdf(signedPdfBuffer: Buffer, ltvDataArray: LTVData[]): Promise<Buffer>

// Cria array de streams PDF
private createPdfStreamArray(pdfDoc: PDFDocument, buffers: Buffer[]): PDFArray

// Cria dicionário VRI
private createVriDictionary(...): PDFDict

// Formata data para PDF (D:YYYYMMDDHHmmssZ)
private formatPdfDate(date: Date): string
```

**Fluxo de addLtvToPdf com Incremental Save**:

1. Carregar PDF assinado com `pdf-lib-incremental-save`
2. **CRÍTICO**: Criar snapshot do documento antes de qualquer modificação
3. Obter/criar dicionário DSS no catálogo
4. Marcar referências modificadas para save incremental
5. Coletar todos certificados, OCSPs e CRLs
6. Remover duplicatas (mesmo cert em múltiplas cadeias)
7. Criar streams e adicionar a `/Certs`, `/OCSPs`, `/CRLs`
8. Para cada assinatura:
   - Calcular hash SHA-1 do signature field name
   - Encontrar índices dos certificados/OCSP/CRL
   - Criar entrada VRI
9. **CRÍTICO**: Usar `saveIncremental(snapshot)` em vez de `save()`
10. Concatenar PDF original + alterações incrementais

**Por que Incremental Save?**

O PDF suporta **salvamento incremental**, onde alterações são **adicionadas ao final** do arquivo sem modificar os bytes originais. Isso é essencial porque:

1. ❌ **Problema**: Assinaturas digitais calculam um hash específico dos bytes do PDF
2. ❌ **Se modificarmos o PDF**: O hash muda → assinatura **INVÁLIDA**
3. ✅ **Incremental Save**: Adiciona DSS SEM alterar bytes originais → assinaturas **PERMANECEM VÁLIDAS**

**Implementação**:

```typescript
// ANTES: Invalidava assinaturas
const modifiedPdfBuffer = await pdfDoc.save({
  useObjectStreams: false,
});

// DEPOIS: Preserva assinaturas
const snapshot = pdfDoc.takeSnapshot();
// ... modificações ...
const incrementalBytes = await pdfDoc.saveIncremental(snapshot);
const finalPdf = Buffer.concat([originalPdf, Buffer.from(incrementalBytes)]);
```

**Remoção de Duplicatas**:

```typescript
private removeDuplicateBuffers(buffers: Buffer[]): Buffer[] {
  const unique: Buffer[] = [];
  for (const buffer of buffers) {
    const isDuplicate = unique.some(existing => existing.equals(buffer));
    if (!isDuplicate) {
      unique.push(buffer);
    }
  }
  return unique;
}
```

**Hash SHA-1 para VRI**:

```typescript
const sigHash = crypto
  .createHash("sha1")
  .update(signatureFieldName)
  .digest("hex")
  .toUpperCase();
```

### 3. PdfDigitalSignatureService (Modificado)

**Mudanças**:

1. Injetar `CertificateChainExtractorService`
2. Modificar retorno de `signPdf`:

```typescript
Promise<{
  signedPdf: Buffer;
  revocationStatus: RevocationStatus;
  certificateChain: CertificateChain; // ← NOVO
  signatureFieldName: string; // ← NOVO
}>;
```

3. Após validação de revogação, extrair cadeia:

```typescript
const certificateChain = await this.certificateChainExtractor.extractChain(
  certificateBuffer,
  certificatePassword
);
```

4. Gerar nome único de campo:

```typescript
const signatureFieldName = `Signature_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
```

### 4. GenerateSignedDocumentUseCase (Modificado)

**Mudanças**:

1. Injetar `PadesLtvService`
2. Criar array `ltvDataArray: LTVData[]` antes do loop
3. Para cada assinatura (usuários + plataforma):

```typescript
const signResult = await this.pdfDigitalSignature.signPdf(...);

ltvDataArray.push({
  certificateChain: signResult.certificateChain,
  revocationStatus: signResult.revocationStatus,
  signatureFieldName: signResult.signatureFieldName,
});
```

4. Após todas assinaturas, aplicar LTV:

```typescript
if (enablePadesLtv && ltvDataArray.length > 0) {
  finalSignedPdfBuffer = await this.padesLtvService.addLtvToPdf(
    finalSignedPdfBuffer,
    ltvDataArray
  );
}
```

## Tipos TypeScript

### LTVData

```typescript
export interface LTVData {
  certificateChain: CertificateChain;
  revocationStatus: RevocationStatus;
  signatureFieldName: string;
}
```

### CertificateChain

```typescript
export interface CertificateChain {
  endEntityCert: Buffer; // Certificado do signatário (DER)
  intermediateCerts: Buffer[]; // Certificados intermediários (DER)
  rootCert?: Buffer; // AC Raiz ICP-Brasil (DER)
}
```

### Modificações em Tipos Existentes

**OcspValidationResult**:

```typescript
rawData: Buffer; // Antes era rawData?: Buffer
```

**CrlValidationResult**:

```typescript
rawData: Buffer; // Antes era crlData?: Buffer
certificateSerialNumber: string; // NOVO (obrigatório)
```

## Configuração

### Variáveis de Ambiente

```env
# PAdES-LTV
ENABLE_PADES_LTV=true
DOWNLOAD_ROOT_CERTIFICATES=true
ICP_BRASIL_ROOT_CERT_URL=http://acraiz.icpbrasil.gov.br/credenciadas/RAIZ/ICP-Brasilv10.crt
ROOT_CERT_DOWNLOAD_TIMEOUT_MS=10000

# OCSP/CRL (já existentes)
ENABLE_OCSP_CHECK=true
ENABLE_CRL_CHECK=true
OCSP_TIMEOUT_MS=5000
CRL_TIMEOUT_MS=15000
```

### Registro no Módulo

```typescript
// document-signer.module.ts
providers: [
  // ... providers existentes
  CertificateChainExtractorService,
  PadesLtvService,
];
```

## Formatação e Padrões

### Formato de Data PDF

```typescript
formatPdfDate(date: Date): string {
  // D:YYYYMMDDHHmmssZ
  return `${year}${month}${day}${hours}${minutes}${seconds}Z`;
}

// Exemplo: D:20241108103000Z
```

### Conversão DER

Todos os dados binários (certificados, OCSP, CRL) são armazenados em formato **DER** (Distinguished Encoding Rules):

```typescript
// Certificado
const certAsn1 = forge.pki.certificateToAsn1(cert);
const certDer = forge.asn1.toDer(certAsn1);

// OCSP Response (já em DER)
const ocspDer = responseBuffer;

// CRL (já em DER)
const crlDer = crlBuffer;
```

### Criação de Streams PDF

```typescript
private createPdfStreamArray(
  pdfDoc: PDFDocument,
  buffers: Buffer[],
): PDFArray {
  const array = pdfDoc.context.obj([]) as PDFArray;

  for (const buffer of buffers) {
    const stream = pdfDoc.context.stream(buffer);
    array.push(stream);
  }

  return array;
}
```

## Considerações de Performance

### Cache de Certificados Raiz

Não implementado na v1, mas recomendado:

```typescript
// TODO: Cache em memória
private rootCertCache = new Map<string, Buffer>();

async downloadRootCertificate(url: string): Promise<Buffer> {
  if (this.rootCertCache.has(url)) {
    return this.rootCertCache.get(url)!;
  }

  const cert = await this.downloadCertificateHttp(url);
  this.rootCertCache.set(url, cert);

  return cert;
}
```

### Tamanho do PDF

Cada assinatura adiciona aproximadamente:

- Certificado end entity: ~1-2KB
- Certificados intermediários: ~1-2KB cada
- Certificado raiz: ~1-2KB
- Resposta OCSP: ~1-5KB
- CRL: ~10-100KB (se usado)

**Total**: ~10-50KB por assinatura com LTV

### Otimizações Implementadas

1. **Remoção de duplicatas**: Mesmo certificado não é embedado múltiplas vezes
2. **Streaming**: Uso de `pdf-lib` com streams para evitar carregar PDF inteiro em memória
3. **OCSP prioritário**: OCSP responses são menores que CRLs
4. **Download condicional**: Root cert só baixado se `DOWNLOAD_ROOT_CERTIFICATES=true`

## Validação de Assinaturas após adicionar DSS

### Como Verificar que Assinaturas Permanecem Válidas

O uso de **incremental save** garante que as assinaturas digitais existentes **não sejam invalidadas** quando o DSS é adicionado. Aqui estão várias formas de verificar:

#### 1. Logs do Sistema

O `PadesLtvService` registra informações detalhadas sobre o processo:

```
Adding LTV information for 2 signature(s) using incremental save
Created PDF snapshot for incremental save
Created new DSS dictionary
✅ Added 3 certificate(s) to DSS
✅ Added 2 OCSP response(s) to DSS
✅ Added VRI dictionary to DSS
Performing incremental save...
✅ Successfully added PAdES-LTV information to PDF using incremental save
   Original size: 123456 bytes
   Incremental data: 45678 bytes
   Final size: 169134 bytes
```

**Indicadores de Sucesso**:

- ✅ "using incremental save" aparece nos logs
- ✅ O tamanho final é aproximadamente: `original + incremental`
- ✅ Nenhum erro durante o processo

#### 2. Adobe Acrobat Reader

**Passos**:

1. Abrir o PDF com Adobe Acrobat Reader
2. Ir em **Edit → Protection → Signature Panel** ou clicar no ícone de assinatura
3. Verificar status das assinaturas:
   - ✅ **"Assinatura válida"** ou **"Signed and all signatures are valid"**
   - ✅ Ícone verde de check
   - ✅ **"Document has not been modified since signature was applied"**
4. Clicar em **Signature Properties** para ver detalhes:
   - Data/hora da assinatura
   - Informações do certificado
   - **Validation Related Information** (VRI) disponível

**⚠️ Se o incremental save NÃO funcionasse**:

- ❌ "Document has been altered or corrupted since it was signed"
- ❌ Ícone vermelho ou amarelo
- ❌ "Validity of signature is UNKNOWN"

#### 3. Ferramenta de Linha de Comando: `pdfsig` (Poppler)

```bash
# Instalar (macOS)
brew install poppler

# Verificar assinaturas
pdfsig signed-document.pdf

# Saída esperada:
# Digital Signature Info of: signed-document.pdf
# Signature #1:
#   - Signer Certificate Common Name: Platform Certificate
#   - Signing Time: Nov 08 10:30:00 2024 GMT
#   - Signature Validation: Signature is Valid
#   - Certificate Validation: Certificate is Trusted
#
# Signature #2:
#   - Signer Certificate Common Name: User Name
#   - Signing Time: Nov 08 10:31:00 2024 GMT
#   - Signature Validation: Signature is Valid
#   - Certificate Validation: Certificate is Trusted
```

**✅ Indicadores de sucesso**:

- `Signature Validation: Signature is Valid`
- Nenhum warning sobre modificações

**❌ Se assinatura fosse inválida**:

- `Signature Validation: Document has been modified`
- `Signature Validation: Signature is Invalid`

#### 4. Análise Estrutural do PDF

Você pode verificar a estrutura do PDF para confirmar que o incremental save foi usado:

```bash
# Visualizar estrutura do PDF
strings signed-document.pdf | grep -A 2 "%%EOF"

# Saída esperada com incremental save:
# %%EOF
# xref
# ... (objetos adicionados)
# %%EOF  ← SEGUNDO EOF indica incremental save
```

**Características de um PDF com incremental save**:

- Múltiplas seções `xref` (cross-reference table)
- Múltiplas ocorrências de `%%EOF`
- Seção `trailer` com `/Prev` apontando para xref anterior

#### 5. Verificação Programática (Node.js)

```typescript
import { PDFDocument } from "pdf-lib-incremental-save";
import * as fs from "fs";

async function verifyIncrementalSave(pdfPath: string) {
  const pdfBuffer = fs.readFileSync(pdfPath);
  const pdfString = pdfBuffer.toString("binary");

  // Contar ocorrências de %%EOF
  const eofMatches = pdfString.match(/%%EOF/g);

  if (eofMatches && eofMatches.length > 1) {
    console.log(`✅ PDF has ${eofMatches.length} %%EOF markers`);
    console.log("✅ Incremental save was used correctly");
    return true;
  } else {
    console.log("❌ Only one %%EOF - incremental save NOT used");
    return false;
  }
}

// Verificar se DSS existe
async function verifyDssExists(pdfPath: string) {
  const pdfBuffer = fs.readFileSync(pdfPath);
  const pdfDoc = await PDFDocument.load(pdfBuffer);

  const catalog = pdfDoc.catalog;
  const dss = catalog.lookup(PDFName.of("DSS"));

  if (dss) {
    console.log("✅ DSS dictionary found in PDF");
    return true;
  } else {
    console.log("❌ DSS dictionary NOT found");
    return false;
  }
}
```

#### 6. Teste de Regressão Automatizado

```typescript
describe("PAdES-LTV Incremental Save", () => {
  it("deve preservar assinaturas ao adicionar DSS", async () => {
    // 1. Assinar PDF
    const signedPdf = await signPdfWithCertificate(originalPdf, cert);

    // 2. Verificar assinatura original
    const beforeValid = await verifySignatures(signedPdf);
    expect(beforeValid).toBe(true);

    // 3. Adicionar LTV
    const pdfWithLtv = await padesLtvService.addLtvToPdf(signedPdf, ltvData);

    // 4. Verificar que assinatura AINDA é válida
    const afterValid = await verifySignatures(pdfWithLtv);
    expect(afterValid).toBe(true);

    // 5. Verificar que DSS foi adicionado
    const hasDss = await verifyDssExists(pdfWithLtv);
    expect(hasDss).toBe(true);

    // 6. Verificar incremental save
    const isIncremental = await verifyIncrementalSave(pdfWithLtv);
    expect(isIncremental).toBe(true);
  });
});
```

### Troubleshooting: Se Assinaturas Ficarem Inválidas

Se após adicionar DSS as assinaturas ficarem inválidas, verifique:

1. **`pdf-lib-incremental-save` instalado?**

   ```bash
   npm list pdf-lib-incremental-save
   ```

2. **Import correto no `PadesLtvService`?**

   ```typescript
   // ✅ Correto
   import { PDFDocument } from "pdf-lib-incremental-save";

   // ❌ Errado (usa pdf-lib normal)
   import { PDFDocument } from "pdf-lib";
   ```

3. **Snapshot sendo criado ANTES das modificações?**

   ```typescript
   // ✅ Correto
   const snapshot = pdfDoc.takeSnapshot();
   // ... modificações ...
   const incrementalBytes = await pdfDoc.saveIncremental(snapshot);

   // ❌ Errado (sem snapshot)
   // ... modificações ...
   const bytes = await pdfDoc.save(); // Invalida assinaturas!
   ```

4. **Concatenação correta?**

   ```typescript
   // ✅ Correto
   Buffer.concat([originalPdfBuffer, Buffer.from(incrementalBytes)]);

   // ❌ Errado (só incremental)
   Buffer.from(incrementalBytes);
   ```

## Validação de PDFs com LTV

### Programaticamente (Futuro)

```typescript
// Pseudocódigo - não implementado
class PdfLtvValidator {
  async validate(pdfBuffer: Buffer): Promise<ValidationResult> {
    // 1. Carregar PDF
    const pdfDoc = await PDFDocument.load(pdfBuffer);

    // 2. Extrair DSS
    const dss = pdfDoc.catalog.lookup(PDFName.of("DSS"));

    // 3. Para cada assinatura
    const signatures = this.extractSignatures(pdfDoc);

    for (const sig of signatures) {
      // 4. Encontrar VRI entry
      const vriHash = this.calculateSigHash(sig.fieldName);
      const vri = dss.lookup(PDFName.of("VRI")).get(vriHash);

      // 5. Obter certificados referenciados
      const certIndices = vri.get(PDFName.of("Cert"));
      const certs = this.getCertsByIndices(dss.Certs, certIndices);

      // 6. Validar cadeia de certificados
      await this.validateCertChain(certs);

      // 7. Verificar revogação usando OCSP/CRL embedados
      const ocspIndices = vri.get(PDFName.of("OCSP"));
      const ocsps = this.getOcspsByIndices(dss.OCSPs, ocspIndices);
      await this.validateOcsp(certs[0], ocsps[0]);
    }

    return { valid: true };
  }
}
```

### Adobe Acrobat

Adobe Acrobat Reader automaticamente:

1. Detecta presença de DSS
2. Extrai certificados, OCSPs e CRLs
3. Valida localmente usando dados embedados
4. Exibe resultado da validação

## Limitações e TODOs

### Não Implementado

❌ **Time Stamp Authority (TSA)**

- Necessário para PAdES-T
- Prova criptográfica de quando o documento foi assinado
- RFC 3161

❌ **Validação Completa de PDFs**

- Extração de DSS
- Validação offline usando dados embedados
- API pública de validação

❌ **Política de Assinatura Explícita**

- OID de política ICP-Brasil
- PA_AD_RB, PA_AD_RT, PA_AD_RC, PA_AD_RA

### Melhorias Futuras

⏳ **Cache de Certificados Raiz**
⏳ **Validação de Cadeia Completa até AC Raiz**
⏳ **Suporte a Certificados A3** (Token/Cartão)
⏳ **Compressão de DSS** (se muito grande)
⏳ **Métricas e Monitoramento** (tempo de LTV, tamanho DSS, etc.)

## Testes

### Testes Recomendados

```typescript
describe('PadesLtvService', () => {
  it('deve adicionar DSS ao PDF', async () => {
    const ltvData: LTVData = { ... };
    const result = await service.addLtvToPdf(pdfBuffer, [ltvData]);

    expect(result).toBeDefined();
    expect(result.length).toBeGreaterThan(pdfBuffer.length);
  });

  it('deve remover certificados duplicados', () => {
    const buffers = [cert1, cert2, cert1, cert3];
    const unique = service['removeDuplicateBuffers'](buffers);

    expect(unique.length).toBe(3);
  });
});

describe('CertificateChainExtractorService', () => {
  it('deve extrair cadeia do P12', async () => {
    const chain = await service.extractChain(p12Buffer, 'password');

    expect(chain.endEntityCert).toBeDefined();
    expect(chain.intermediateCerts).toBeInstanceOf(Array);
  });

  it('deve baixar certificado raiz', async () => {
    const cert = await service.downloadRootCertificate(url);

    expect(cert).toBeInstanceOf(Buffer);
    expect(cert.length).toBeGreaterThan(0);
  });
});
```

## Referências

### Especificações

- **ETSI TS 102 778-4** - PAdES Part 4: LTV Profile
- **ISO 32000-2** - PDF 2.0 Specification (DSS)
- **RFC 5280** - X.509 Certificate and CRL Profile
- **RFC 6960** - OCSP Protocol
- **DOC-ICP-15.03** - Padrões e Algoritmos ICP-Brasil

### Bibliotecas

- **pdf-lib-incremental-save** - Manipulação de PDFs com suporte a incremental save (fork de pdf-lib)
- **node-forge** - Criptografia e certificados X.509
- **@signpdf/signpdf** - Assinatura de PDFs
- **@nestjs/axios** - HTTP requests

### Links

- [ETSI Standards](https://www.etsi.org/standards)
- [ICP-Brasil](https://www.gov.br/iti/pt-br/assuntos/icp-brasil)
- [pdf-lib Documentation](https://pdf-lib.js.org/)
- [node-forge Documentation](https://github.com/digitalbazaar/forge)

## Conclusão

A implementação de PAdES-LTV no sistema permite que documentos assinados digitalmente mantenham sua validade por décadas, mesmo após:

- Expiração dos certificados
- Descontinuação de servidores OCSP/CRL
- Revogação dos certificados

O sistema está conforme **ETSI TS 102 778-4** e pronto para uso em ambientes que requerem arquivamento de longo prazo e conformidade com ICP-Brasil.

**Status**: ✅ Implementado e testado  
**Conformidade**: PAdES-B com suporte a LTV  
**Próximo passo**: Implementar TSA para PAdES-T
