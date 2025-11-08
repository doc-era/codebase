# Configuração de Assinatura Digital de PDFs

## Visão Geral

Este documento explica como configurar a assinatura digital criptográfica de documentos PDF para garantir:

- ✅ **Integridade**: O documento não foi alterado após a assinatura
- ✅ **Autenticidade**: O documento foi gerado pela sua plataforma
- ✅ **Não-repúdio**: Impossibilita negar a autoria do documento
- ✅ **Validade Jurídica**: Segue padrões PAdES (PDF Advanced Electronic Signatures)

## Diferença: Assinatura Visual vs Digital

### Assinatura Visual (Implementado em `pdf-signature-renderer.service.ts`)

- Adiciona texto e informações visuais no PDF
- Mostra quem assinou, quando, IP, etc.
- **NÃO** garante integridade criptográfica
- Pode ser facilmente adulterada

### Assinatura Digital (Implementado em `pdf-digital-signature.service.ts`)

- Usa certificado digital para assinar criptograficamente o PDF
- Cria uma assinatura que pode ser verificada
- **GARANTE** integridade e autenticidade
- Não pode ser adulterada sem invalidar a assinatura
- Tem validade jurídica

## Requisitos

1. **Certificado Digital no formato P12/PFX**
   - Para **desenvolvimento**: Certificado auto-assinado (self-signed)
   - Para **produção**: Certificado ICP-Brasil ou equivalente

2. **Bibliotecas Node.js**
   ```bash
   pnpm add @signpdf/signpdf @signpdf/signer-p12 @signpdf/placeholder-plain
   ```

## Passo 1: Gerar Certificado para Desenvolvimento

### Usando OpenSSL (self-signed):

```bash
# 1. Gerar chave privada
openssl genrsa -out private.key 2048

# 2. Gerar certificado auto-assinado
openssl req -new -x509 -key private.key -out certificate.crt -days 365 \
  -subj "/C=BR/ST=SP/L=SaoPaulo/O=MinhaEmpresa/CN=Sistema de Assinatura Digital"

# 3. Converter para formato P12/PFX
openssl pkcs12 -export -out certificate.p12 \
  -inkey private.key \
  -in certificate.crt \
  -name "Certificado de Desenvolvimento"
# Você será solicitado a definir uma senha - guarde-a!
```

## Passo 2: Armazenar o Certificado com Segurança

### ❌ NÃO FAÇA:

- Commitar o certificado no Git
- Deixar em pastas públicas
- Usar senhas fracas

### ✅ FAÇA:

```bash
# Criar diretório seguro (fora do repositório)
mkdir -p /secure/certificates
mv certificate.p12 /secure/certificates/

# Definir permissões restritas
chmod 600 /secure/certificates/certificate.p12
```

## Passo 3: Configurar Variáveis de Ambiente

Adicione no seu `.env`:

```env
# Assinatura Digital de PDF
PDF_SIGNATURE_CERTIFICATE_PATH=/secure/certificates/certificate.p12
PDF_SIGNATURE_CERTIFICATE_PASSWORD=sua_senha_segura_aqui
PLATFORM_NAME=Sistema de Assinatura Digital
PLATFORM_CONTACT_EMAIL=contato@empresa.com.br
```

## Passo 4: Produção - Certificado ICP-Brasil

Para ter **validade jurídica completa** no Brasil, você precisa de um certificado **ICP-Brasil**:

### Opções de Certificados ICP-Brasil:

1. **e-CNPJ (Pessoa Jurídica)**
   - Vinculado ao CNPJ da empresa
   - Validade jurídica para representar a empresa
   - Autoridades: Serpro, Certisign, Soluti, etc.
   - Custo: R$ 200-500/ano

2. **e-CPF (Pessoa Física)**
   - Vinculado ao CPF de um responsável
   - Menor custo
   - Menos indicado para uso corporativo

3. **Certificado A1 vs A3**
   - **A1**: Arquivo digital (P12/PFX) - ideal para servidores
   - **A3**: Cartão/token físico - mais seguro mas difícil de usar em servidores

### Recomendação:

**e-CNPJ A1** - Permite instalação em servidor e automação

## Passo 5: Registrar o Serviço no Module

Adicione em `document-signer.module.ts`:

```typescript
import { PdfDigitalSignatureService } from "./services/pdf-digital-signature.service";

@Module({
  providers: [
    // ... outros providers
    PdfDigitalSignatureService,
  ],
})
export class DocumentSignerModule {}
```

## Passo 6: Validação e Verificação

### Verificar Assinatura Digital no PDF:

**No Adobe Acrobat Reader:**

1. Abra o PDF assinado
2. Clique no painel de assinaturas (lado esquerdo)
3. Veja o status da assinatura
4. Para certificados auto-assinados, você verá "Assinatura válida, identidade não verificada"
5. Para certificados ICP-Brasil, verá "Assinatura válida e certificada"

**Programaticamente:**
Use ferramentas como:

- `pdfsig` (Poppler utils): `pdfsig documento.pdf`
- Adobe PDF Services API
- Biblioteca `@signpdf/verify`

## Considerações de Segurança

### 🔐 Proteção do Certificado:

1. Use HSM (Hardware Security Module) em produção se possível
2. Nunca exponha a senha em logs
3. Rotacione certificados antes do vencimento
4. Mantenha backup seguro dos certificados

### 🔍 Auditoria:

- Registre todas as assinaturas digitais em logs
- Monitore uso anormal do certificado
- Tenha procedimento para revogação em caso de comprometimento

## Padrões e Compliance

### PAdES (PDF Advanced Electronic Signatures):

- Padrão ETSI (European Telecommunications Standards Institute)
- Define como incorporar assinaturas digitais em PDFs
- Níveis: PAdES-B, PAdES-T, PAdES-LT, PAdES-LTA

### ICP-Brasil (Infraestrutura de Chaves Públicas Brasileira):

- Padrão brasileiro de certificação digital
- Obrigatório para documentos com validade jurídica no Brasil
- DOC-ICP-15: Padrão de assinatura digital

## Troubleshooting

### "Certificate not found"

- Verifique o caminho em `PDF_SIGNATURE_CERTIFICATE_PATH`
- Confirme que o arquivo existe e tem permissões de leitura

### "Invalid password"

- Confirme a senha em `PDF_SIGNATURE_CERTIFICATE_PASSWORD`
- Teste com: `openssl pkcs12 -in certificate.p12 -noout`

### "Signature invalid" ao verificar

- Certificado auto-assinado não é confiável por padrão
- Adicione o certificado aos certificados confiáveis do sistema
- Ou use certificado ICP-Brasil para produção

## Validação de Revogação de Certificados (OCSP e CRL)

### Visão Geral

O sistema implementa validação de revogação de certificados conforme padrão ICP-Brasil, verificando se o certificado foi revogado antes de assinar documentos.

### Métodos de Validação

#### OCSP (Online Certificate Status Protocol)

- **Prioridade**: Primária (tentado primeiro)
- **Velocidade**: ~200ms por validação
- **Protocolo**: RFC 6960
- **Vantagens**: Rápido, respostas em tempo real
- **Desvantagens**: Requer conectividade com servidor OCSP

#### CRL (Certificate Revocation List)

- **Prioridade**: Fallback (usado se OCSP falhar)
- **Velocidade**: ~2-5s por validação (primeiro download)
- **Protocolo**: RFC 5280
- **Vantagens**: Funciona offline após download, cache disponível
- **Desvantagens**: Mais lento, listas podem ser grandes (1-10MB)

### Arquitetura

```
Assinatura Solicitada
      ↓
[CertificateRevocationCheckerService]
      ↓
Tenta OCSP (5s timeout, 2 retries)
      ↓
Se falhar ou UNKNOWN → Tenta CRL (15s timeout, 2 retries)
      ↓
Se certificado REVOGADO → Bloqueia assinatura
      ↓
Se certificado VÁLIDO → Prossegue com assinatura
```

### Variáveis de Ambiente

Adicione no `.env`:

```env
# Validação de Revogação de Certificados
ENABLE_REVOCATION_CHECK=true
ENABLE_OCSP_CHECK=true
ENABLE_CRL_CHECK=true

# Timeouts (em milissegundos)
OCSP_TIMEOUT_MS=5000          # 5 segundos
CRL_TIMEOUT_MS=15000          # 15 segundos

# Configurações de Retry
REVOCATION_CHECK_MAX_RETRIES=2

# Cache de CRLs
CRL_CACHE_ENABLED=true

# Comportamento em caso de falha
# true = bloqueia assinatura se não conseguir validar
# false = permite assinatura mas registra warning
BLOCK_ON_REVOCATION_CHECK_FAILURE=true
```

### Requisitos de Rede

Para produção, **é essencial** que o servidor tenha acesso HTTP de saída para:

#### Servidores OCSP ICP-Brasil (exemplos):

- `http://ocsp.icp-brasil.gov.br`
- `http://ocsp.serproacf.serpro.gov.br`
- `http://ocsp.certisign.com.br`
- `http://ocsp.valid.com.br`

#### Servidores CRL ICP-Brasil (exemplos):

- `http://repositorio.icp-brasil.gov.br`
- `http://ccd.acraizcomum.icp-brasil.gov.br`
- `http://crl.certisign.com.br`

**Importante**: Configure seu firewall para permitir requisições HTTP (porta 80) para estes domínios.

### Logs e Monitoramento

O sistema gera logs detalhados para auditoria:

```
[CertificateRevocationCheckerService] Checking revocation status for certificate ABC123
[OcspValidatorService] OCSP URL found: http://ocsp.example.com
[OcspValidatorService] Sending OCSP request to http://ocsp.example.com
[OcspValidatorService] Certificate ABC123 is VALID (via OCSP)
[PdfDigitalSignatureService] Certificate is VALID (checked via OCSP)
```

Logs de certificado revogado:

```
[OcspValidatorService] Certificate ABC123 is REVOKED (via OCSP)
[PdfDigitalSignatureService] Certificado revogado em 2024-01-15T10:30:00.000Z. Razão: keyCompromise. Método de verificação: OCSP
```

### Cache de CRLs

O sistema mantém cache em memória das CRLs baixadas:

- **Validade**: Até o campo `nextUpdate` da CRL
- **Capacidade**: 100 CRLs em cache
- **Limpeza**: Automática quando expiradas

Para verificar estatísticas do cache (útil para debug):

```typescript
const stats = crlCacheService.getCacheStats();
console.log(`Cache size: ${stats.size}/${stats.maxSize}`);
```

### Troubleshooting

#### "OCSP validation failed" / "CRL validation failed"

**Causa**: Servidor OCSP/CRL não acessível

**Solução**:

1. Verifique conectividade de rede
2. Confirme que firewall permite saída HTTP
3. Teste manualmente: `curl http://ocsp.icp-brasil.gov.br`
4. Verifique se `BLOCK_ON_REVOCATION_CHECK_FAILURE=false` se quiser permitir assinatura

#### "No OCSP URL found in certificate"

**Causa**: Certificado não possui extensão AIA com URL OCSP

**Solução**:

- Sistema automaticamente tentará CRL
- Certificados ICP-Brasil sempre têm OCSP e CRL

#### "No CRL distribution points found"

**Causa**: Certificado não possui extensão CDP

**Solução**:

- Verifique se está usando certificado ICP-Brasil válido
- Certificados de desenvolvimento podem não ter estas extensões

#### Performance Lenta nas Assinaturas

**Causa**: Downloads de CRL grandes ou OCSP lento

**Solução**:

1. Habilite cache: `CRL_CACHE_ENABLED=true`
2. Ajuste timeouts se necessário
3. Prefira OCSP (geralmente mais rápido)
4. Considere aumentar `OCSP_TIMEOUT_MS` se conexão lenta

### Conformidade ICP-Brasil

Com esta implementação, o sistema está conforme:

- ✅ **DOC-ICP-01**: Validação de revogação obrigatória
- ✅ **DOC-ICP-15**: Verificação antes da assinatura
- ✅ **RFC 6960**: Implementação OCSP
- ✅ **RFC 5280**: Implementação CRL

### Testes Manuais

Para testar a validação:

1. **Certificado válido**: Sistema deve prosseguir normalmente
2. **Certificado revogado**: Sistema deve bloquear com erro claro
3. **Sem conectividade**:
   - Se `BLOCK_ON_REVOCATION_CHECK_FAILURE=true`: Bloqueia
   - Se `false`: Permite mas loga warning

### Metadata Armazenado

Informações de validação são armazenadas em `signatures.metadata`:

```json
{
  "revocationCheck": {
    "method": "ocsp",
    "checkedAt": "2024-11-08T10:30:00Z",
    "status": "valid",
    "certificateSerialNumber": "ABC123",
    "responderUrl": "http://ocsp.icp-brasil.gov.br"
  }
}
```

## PAdES-LTV (Long Term Validation)

### O que é PAdES-LTV?

PAdES-LTV é um perfil avançado de assinatura digital que permite **validação de documentos por décadas**, mesmo após:

- Expiração dos certificados digitais
- Revogação dos certificados
- Descontinuação dos servidores OCSP/CRL

O sistema implementa conformidade com **ETSI TS 102 778-4** (PAdES Part 4: LTV Profile).

### Arquitetura do DSS (Document Security Store)

O PAdES-LTV adiciona um dicionário **DSS** no PDF contendo:

```
PDF Catalog
└── /DSS (Document Security Store)
    ├── /Certs [array]      → Cadeia completa de certificados (DER)
    ├── /OCSPs [array]      → Respostas OCSP embedadas
    ├── /CRLs [array]       → CRLs embedadas
    └── /VRI (dictionary)   → Validation Related Information
        └── <signature-hash>
            ├── /Cert [refs to certs]
            ├── /OCSP [refs to OCSP] ou /CRL [refs to CRL]
            └── /TU (timestamp da validação)
```

### Configuração

#### Variáveis de Ambiente

Adicione ao seu `.env`:

```env
# PAdES-LTV Configuration
ENABLE_PADES_LTV=true
DOWNLOAD_ROOT_CERTIFICATES=true
ICP_BRASIL_ROOT_CERT_URL=http://acraiz.icpbrasil.gov.br/credenciadas/RAIZ/ICP-Brasilv10.crt
ROOT_CERT_DOWNLOAD_TIMEOUT_MS=10000
```

#### Parâmetros

| Variável                        | Descrição                                | Valor Padrão | Obrigatório |
| ------------------------------- | ---------------------------------------- | ------------ | ----------- |
| `ENABLE_PADES_LTV`              | Ativar/desativar PAdES-LTV               | `false`      | Não         |
| `DOWNLOAD_ROOT_CERTIFICATES`    | Baixar certificados raiz automaticamente | `true`       | Não         |
| `ICP_BRASIL_ROOT_CERT_URL`      | URL do certificado raiz ICP-Brasil       | URL padrão   | Não         |
| `ROOT_CERT_DOWNLOAD_TIMEOUT_MS` | Timeout para download de certificados    | `10000`      | Não         |

### Como Funciona

1. **Durante a Assinatura**:
   - Sistema extrai cadeia completa de certificados do P12
   - Valida revogação via OCSP ou CRL
   - Captura resposta OCSP/CRL bruta (raw data)
   - Tenta baixar certificado raiz ICP-Brasil
   - Cada assinatura gera um objeto `LTVData`

2. **Após Todas as Assinaturas**:
   - Sistema coleta todos os dados LTV de cada assinatura
   - Cria/atualiza dicionário DSS no PDF
   - **Usa incremental save** para preservar assinaturas existentes
   - Embeda certificados, OCSP responses e CRLs
   - Cria VRI mapping cada assinatura aos seus dados de validação

3. **Resultado**:
   - PDF pode ser validado **offline** no futuro
   - Validação permanece válida por **décadas**
   - **Assinaturas digitais originais permanecem válidas**
   - Conforme **ETSI TS 102 778-4**

### Incremental Save: Preservando Assinaturas Digitais

⚠️ **PROBLEMA CRÍTICO**: Adicionar DSS ao PDF modifica o documento, o que normalmente **invalidaria todas as assinaturas digitais**.

✅ **SOLUÇÃO**: O sistema usa **pdf-lib-incremental-save**, que adiciona o DSS ao **final do arquivo PDF** sem modificar os bytes originais.

**Como funciona**:

```
PDF Original com Assinaturas (bytes 0-N)
    ↓
%%EOF  ← Primeira marca de fim
    ↓
Seção Incremental com DSS (bytes N+1 até M)
    ↓
%%EOF  ← Segunda marca de fim
```

**Resultado**:

- ✅ Assinaturas continuam válidas (bytes originais intactos)
- ✅ DSS adicionado e funcional
- ✅ Adobe Reader valida tudo corretamente
- ✅ Ferramenta `pdfsig` confirma validade

### Requisitos de Rede

Para funcionamento ideal do PAdES-LTV:

1. **Acesso HTTP/HTTPS** para:
   - `http://acraiz.icpbrasil.gov.br` - Certificados raiz
   - URLs de AIA (Authority Information Access) dos certificados

2. **Firewall**: Liberar saída nas portas 80 e 443

3. **DNS**: Resolução correta de domínios ICP-Brasil

### Logs e Monitoramento

O sistema gera logs detalhados:

```
[PdfDigitalSignatureService] Extracting certificate chain for LTV...
[CertificateChainExtractorService] Found 2 certificate(s) in P12
[CertificateChainExtractorService] Extracted 1 intermediate certificate(s)
[CertificateChainExtractorService] Downloading ICP-Brasil root certificate from http://...
[CertificateChainExtractorService] ✅ Root certificate downloaded successfully
[GenerateSignedDocumentUseCase] Applying PAdES-LTV to PDF with 2 signature(s)
[PadesLtvService] Total validation data: 4 cert(s), 2 OCSP(s), 0 CRL(s)
[PadesLtvService] ✅ Added 4 certificate(s) to DSS
[PadesLtvService] ✅ Added 2 OCSP response(s) to DSS
[PadesLtvService] ✅ Added VRI dictionary to DSS
[GenerateSignedDocumentUseCase] ✅ PAdES-LTV information added successfully
```

### Validação de PDFs com LTV

Para validar um PDF com informações LTV:

1. **Adobe Acrobat Reader**: Abrir PDF → Assinaturas → Ver detalhes
   - Verifica automaticamente usando DSS embedado
   - Não precisa de conexão internet
   - ✅ **Assinaturas devem aparecer como válidas** mesmo após adicionar DSS

2. **Linha de Comando (pdfsig)**:

   ```bash
   # Instalar Poppler
   brew install poppler  # macOS
   apt-get install poppler-utils  # Linux

   # Verificar assinaturas
   pdfsig documento-assinado.pdf

   # Saída esperada:
   # Signature #1:
   #   - Signature Validation: Signature is Valid
   #   - Certificate Validation: Certificate is Trusted
   ```

3. **Programaticamente**: Usar `PdfSignatureExtractorService`
   - Extrai DSS do PDF
   - Valida certificados contra CRLs/OCSPs embedados

### Verificando que Incremental Save Funcionou

Para confirmar que as assinaturas **não foram invalidadas** após adicionar DSS:

```bash
# Contar marcadores %%EOF no PDF
grep -c "%%EOF" documento-assinado.pdf

# Resultado esperado: 2 ou mais
# (1 da assinatura original + 1 do DSS incremental)
```

**Checklist de Validação**:

- ✅ Logs mostram "using incremental save"
- ✅ Múltiplos `%%EOF` no PDF
- ✅ Adobe Reader mostra assinaturas válidas
- ✅ `pdfsig` confirma: "Signature is Valid"
- ✅ Tamanho final = original + incremental data

### Troubleshooting

#### Assinaturas ficam inválidas após adicionar DSS

**Sintoma**: Adobe Reader mostra "Document has been altered or corrupted" ou `pdfsig` indica "Signature is Invalid"

**Causa**: Incremental save não foi usado corretamente

**Diagnóstico**:

```bash
# Verificar número de %%EOF (deve ser > 1)
grep -c "%%EOF" documento-assinado.pdf

# Se retornar 1, incremental save NÃO foi usado
```

**Soluções**:

1. **Verificar instalação da biblioteca**:

   ```bash
   npm list pdf-lib-incremental-save
   ```

2. **Verificar import no código**:

   ```typescript
   // ✅ Correto
   import { PDFDocument } from "pdf-lib-incremental-save";

   // ❌ Errado
   import { PDFDocument } from "pdf-lib";
   ```

3. **Verificar logs**:
   - Deve aparecer: "using incremental save"
   - Deve aparecer: "Performing incremental save..."
   - Se não aparecer, o PadesLtvService não está usando a versão correta

#### LTV não está sendo aplicado

**Sintoma**: Logs mostram "PAdES-LTV is disabled"

**Solução**: Verificar `ENABLE_PADES_LTV=true` no .env

#### Falha ao baixar certificado raiz

**Sintoma**: `Failed to download root certificate`

**Causas possíveis**:

1. Sem acesso à internet
2. Firewall bloqueando
3. URL incorreta

**Solução**:

```bash
# Testar conectividade
curl http://acraiz.icpbrasil.gov.br/credenciadas/RAIZ/ICP-Brasilv10.crt

# Se falhar, desabilitar download automático
DOWNLOAD_ROOT_CERTIFICATES=false
```

#### PDF não valida offline

**Sintoma**: Adobe pede conexão internet

**Diagnóstico**:

```bash
# Verificar se DSS foi embedado
grep -a "DSS" documento-assinado.pdf
```

**Solução**: Verificar se ENABLE_PADES_LTV estava true durante assinatura

### Benefícios do PAdES-LTV

✅ **Validade temporal estendida**: Documentos validáveis por décadas  
✅ **Validação offline**: Não depende de servidores externos  
✅ **Conformidade ICP-Brasil**: Adequado para uso legal/judicial  
✅ **Arquivamento seguro**: Ideal para GED corporativo  
✅ **Prova de conceito**: Timestamp da validação embedado

### Limitações

❌ **Não implementado**: Time Stamp Authority (TSA) para PAdES-T  
❌ **Tamanho do PDF**: Aumenta ~10-50KB por assinatura (devido aos certificados embedados)  
⚠️ **Dependência de P12**: Certificados devem conter cadeia completa

## Políticas de Assinatura ICP-Brasil

### O que são Políticas de Assinatura?

As **Políticas de Assinatura** definem os **requisitos técnicos e procedurais** que uma assinatura digital deve atender para ter validade jurídica no Brasil, conforme **DOC-ICP-15.03**.

Cada política possui um **OID (Object Identifier)** único que é incluído no momento da assinatura.

### Políticas Disponíveis

| Política     | OID                 | Descrição                                | Requer Timestamp | Requer OCSP/CRL | Requer LTV | Validade Esperada |
| ------------ | ------------------- | ---------------------------------------- | ---------------- | --------------- | ---------- | ----------------- |
| **PA_AD_RB** | `2.16.76.1.7.1.1.1` | Referências Básicas - Mínimo obrigatório | ❌ Não           | ❌ Não          | ❌ Não     | 1 ano             |
| **PA_AD_RT** | `2.16.76.1.7.1.1.2` | Referências de Tempo - Com Timestamp     | ✅ **Sim**       | ❌ Não          | ❌ Não     | 5 anos            |
| **PA_AD_RC** | `2.16.76.1.7.1.1.3` | Referências Completas - Com validação    | ✅ **Sim**       | ✅ **Sim**      | ❌ Não     | 10 anos           |
| **PA_AD_RA** | `2.16.76.1.7.1.1.4` | Referências para Arquivamento - LTV      | ✅ **Sim**       | ✅ **Sim**      | ✅ **Sim** | 30+ anos          |

### Como o Sistema Determina a Política

O sistema **determina automaticamente** qual política usar baseado nas **features habilitadas**:

```typescript
// Lógica de determinação automática
if (hasRevocationCheck && hasTimestamp && hasLTV) {
  return PA_AD_RA; // Tudo habilitado → Melhor política
}

if (hasRevocationCheck && hasTimestamp) {
  return PA_AD_RC; // Validação completa
}

if (hasTimestamp) {
  return PA_AD_RT; // Apenas timestamp
}

return PA_AD_RB; // Básico (padrão atual)
```

### Estado Atual do Sistema

| Feature                           | Status                     | Política Resultante                              |
| --------------------------------- | -------------------------- | ------------------------------------------------ |
| Certificado Digital               | ✅ Implementado            | -                                                |
| Validação de Revogação (OCSP/CRL) | ✅ **Implementado**        | -                                                |
| Timestamp (TSA)                   | ❌ **Pendente**            | -                                                |
| LTV (DSS)                         | ✅ Implementado (opcional) | -                                                |
| **Política Atual**                | -                          | **PA_AD_RB** (sem LTV)<br>**PA_AD_RA** (com LTV) |

⚠️ **Nota Importante**:

- Com `ENABLE_PADES_LTV=false` → Sistema usa **PA_AD_RB**
- Com `ENABLE_PADES_LTV=true` → Sistema usa **PA_AD_RA** (porém sem TSA completo)
- Para **PA_AD_RT** ou **PA_AD_RC** completos → Necessário implementar TSA (Timestamp Authority)

### O que é Registrado

O sistema registra a política usada em **duas localizações**:

#### 1. Logs do Sistema

```
[PdfDigitalSignatureService] Using signature policy: PA_AD_RA (OID: 2.16.76.1.7.1.1.4)
  - Política de Assinatura Digital com Referências para Arquivamento
  - Expected validity: 30 years
✅ PDF signed successfully (field: Signature_1699...)
   Policy: PA_AD_RA (2.16.76.1.7.1.1.4)
```

#### 2. Metadata do Banco de Dados

A política é armazenada em `signed_document_versions.metadata`:

```json
{
  "signers": [...],
  "generatedAt": "2024-11-08T12:00:00Z",
  "originalDocumentHash": "abc123...",
  "signaturePolicies": [
    {
      "type": "PA_AD_RA",
      "oid": "2.16.76.1.7.1.1.4",
      "description": "Política de Assinatura Digital com Referências para Arquivamento",
      "appliedAt": "2024-11-08T12:00:00.000Z",
      "requirements": {
        "certificate": true,
        "revocationCheck": true,
        "timestamp": true,
        "ltv": true,
        "minValidityYears": 30
      }
    }
  ]
}
```

### Quando Cada Política é Apropriada

#### PA_AD_RB - Referências Básicas

- ✅ Documentos internos de curto prazo
- ✅ Contratos simples com validade de meses
- ✅ Desenvolvimento e testes
- ❌ Não recomendado para documentos importantes

#### PA_AD_RT - Referências de Tempo

- ✅ Documentos com validade de médio prazo (anos)
- ✅ Contratos com data de assinatura crítica
- ✅ Quando timestamp é obrigatório legalmente
- ❌ Requer integração com TSA (não implementado)

#### PA_AD_RC - Referências Completas

- ✅ Documentos importantes com validação robusta
- ✅ Contratos de alto valor
- ✅ Documentos que podem ser auditados
- ❌ Requer TSA + OCSP/CRL no momento da assinatura

#### PA_AD_RA - Referências para Arquivamento (Atual com LTV)

- ✅ **Documentos de longo prazo** (décadas)
- ✅ **Arquivamento corporativo** (GED)
- ✅ **Documentos fiscais** e jurídicos
- ✅ **Máxima conformidade** com ICP-Brasil
- ⚠️ Requer `ENABLE_PADES_LTV=true`

### Checklist de Conformidade

Para conformidade completa com ICP-Brasil:

- [x] **Certificado Digital** ICP-Brasil A1
- [x] **Validação de Revogação** (OCSP/CRL)
- [x] **OID de Política** registrado no metadata
- [x] **DSS (Document Security Store)** opcional via LTV
- [ ] **Timestamp (TSA)** - Pendente implementação
- [ ] **Política de Assinatura** embedada no signature dictionary

### Próximas Implementações

Para alcançar **PA_AD_RT**, **PA_AD_RC** e **PA_AD_RA completos**:

1. **Timestamp Authority (TSA)** - RFC 3161
   - Provar criptograficamente quando o documento foi assinado
   - Necessário para PA_AD_RT, PA_AD_RC e PA_AD_RA completos

2. **Embedding de OID no PDF**
   - Incluir OID da política no signature dictionary do PDF
   - Atualmente registrado apenas em logs e metadata

3. **Conformidade Total DOC-ICP-15.03**
   - Validação de cadeia completa até AC Raiz
   - Suporte a certificados A3 (HSM/Token)

## Próximos Passos

1. ✅ Implementar assinatura digital básica
2. ✅ Adicionar suporte a múltiplas assinaturas
3. ✅ Implementar validação de revogação (OCSP/CRL)
4. ⏳ Adicionar timestamp authority (RFC 3161) para PAdES-T
5. ✅ **Embedar informações OCSP/CRL no PDF (PAdES-LTV)**
6. ⏳ Implementar validação/verificação completa de PDFs assinados

## Referências

- [ICP-Brasil - Manual de Certificação](https://www.gov.br/iti/pt-br/assuntos/icp-brasil)
- [PAdES Standard - ETSI](https://www.etsi.org/deliver/etsi_ts/102700_102799/10277804/01.01.02_60/ts_10277804v010102p.pdf)
- [Node-SignPDF Documentation](https://github.com/vbuch/node-signpdf)
- [Medida Provisória 2.200-2/2001](http://www.planalto.gov.br/ccivil_03/mpv/antigas_2001/2200-2.htm) - Base legal ICP-Brasil
