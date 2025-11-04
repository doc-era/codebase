# Sistema de Assinatura Digital de Documentos

## 📋 Visão Geral

Este módulo implementa um sistema completo de assinatura digital de documentos PDF com dois níveis de assinatura:

1. **Assinatura Visual** (`pdf-signature-renderer.service.ts`)
   - Adiciona informações visuais no PDF
   - Mostra quem assinou, quando, IP, user agent, etc.
   - Inclui hash SHA-256 do documento
   - ✅ **Implementado e funcionando**

2. **Assinatura Digital Criptográfica** (`pdf-digital-signature.service.ts`)
   - Assina criptograficamente o PDF com certificado digital
   - Garante integridade, autenticidade e não-repúdio
   - Segue padrões PAdES para validade jurídica
   - ⚠️ **Implementado mas requer instalação de dependências**

## 🚀 Instalação Rápida

### Quick Start (3 comandos):

```bash
# 1. Instalar dependências
cd apps/api
pnpm add @signpdf/signpdf @signpdf/signer-p12 @signpdf/placeholder-plain

# 2. Gerar certificado
./scripts/generate-dev-certificate.sh

# 3. Reiniciar aplicação
pnpm run start:dev
```

Pronto! ✨

---

### Passo 1: Instalar dependências

```bash
cd apps/api
pnpm add @signpdf/signpdf @signpdf/signer-p12 @signpdf/placeholder-plain
```

### Passo 2: Configurar certificado (desenvolvimento)

**Opção Automática (Recomendada):**

```bash
./scripts/generate-dev-certificate.sh
```

**Opção Manual:**

```bash
# Gerar certificado auto-assinado para testes
cd /tmp
openssl genrsa -out private.key 2048
openssl req -new -x509 -key private.key -out certificate.crt -days 365 \
  -subj "/C=BR/ST=SP/L=SaoPaulo/O=SuaEmpresa/CN=Sistema Assinatura"
openssl pkcs12 -export -out certificate.p12 \
  -inkey private.key -in certificate.crt \
  -name "Certificado Dev" -passout pass:dev123

# Criar diretório seguro
mkdir -p ~/certificates
mv certificate.p12 ~/certificates/
chmod 600 ~/certificates/certificate.p12
```

### Passo 4: Configurar variáveis de ambiente

Adicione no `.env`:

```env
# Assinatura Digital de PDF
PDF_SIGNATURE_CERTIFICATE_PATH=/Users/seu-usuario/certificates/certificate.p12
PDF_SIGNATURE_CERTIFICATE_PASSWORD=dev123
PLATFORM_NAME=Sistema de Assinatura Digital
PLATFORM_CONTACT_EMAIL=contato@empresa.com.br
```

## 📚 Documentação Completa

Para documentação detalhada sobre:

- Como gerar certificados de produção (ICP-Brasil)
- Padrões PAdES e compliance
- Segurança e boas práticas
- Troubleshooting

👉 Veja: [DIGITAL_SIGNATURE_SETUP.md](./DIGITAL_SIGNATURE_SETUP.md)

## 🏗️ Arquitetura

### Fluxo de Assinatura

```
1. Usuários assinam documento (email/senha)
   ↓
2. Quando todas assinaturas completas → Evento disparado
   ↓
3. GenerateSignedDocumentUseCase executado
   ↓
4. PDF original baixado do S3
   ↓
5. Assinaturas visuais adicionadas (PdfSignatureRendererService)
   ├─ Informações dos signatários
   ├─ IP, User Agent, Geolocation
   ├─ Timestamps
   └─ Hash SHA-256
   ↓
6. Assinatura digital aplicada (PdfDigitalSignatureService)
   └─ Certificado da plataforma assina criptograficamente
   ↓
7. PDF assinado salvo no S3
   ↓
8. SignedDocumentVersion criado com metadata completo
```

### Serviços

| Serviço                          | Responsabilidade                    | Status          |
| -------------------------------- | ----------------------------------- | --------------- |
| `EmailPasswordSignatureProvider` | Autenticação por email/senha        | ✅ Funcionando  |
| `PdfSignatureRendererService`    | Adiciona informações visuais no PDF | ✅ Funcionando  |
| `PdfDigitalSignatureService`     | Assina digitalmente o PDF           | ⚠️ Requer setup |
| `GenerateSignedDocumentUseCase`  | Orquestra todo o processo           | ✅ Funcionando  |

### Use Cases

| Use Case                        | Descrição                               |
| ------------------------------- | --------------------------------------- |
| `CreateSignatureRequestUseCase` | Cria solicitação de assinatura          |
| `AuthenticateAndSignUseCase`    | Autentica usuário e registra assinatura |
| `GenerateSignedDocumentUseCase` | Gera PDF final com todas assinaturas    |
| `ListSignedVersionsUseCase`     | Lista versões assinadas de documentos   |

## 🔒 Segurança e Compliance

### Dados Capturados por Assinatura

Cada assinatura armazena:

- ✅ Nome e email do signatário
- ✅ Timestamp (ISO 8601)
- ✅ Método de autenticação
- ✅ IP Address
- ✅ User Agent (navegador/dispositivo)
- ✅ Geolocalização (se disponível)
- ✅ ID do usuário (se registrado)
- ✅ Metadata adicional

### Chain of Custody

O sistema mantém trilha de auditoria completa:

```json
{
  "signatureRequestId": "uuid",
  "signers": [
    {
      "name": "João Silva",
      "email": "joao@empresa.com",
      "signedAt": "2024-11-01T10:30:00.000Z",
      "authenticationMethod": "email_password",
      "signerId": "uuid",
      "userId": "uuid",
      "ipAddress": "192.168.1.100",
      "userAgent": "Mozilla/5.0...",
      "geolocation": { "lat": -23.55052, "lng": -46.633308 }
    }
  ],
  "generatedAt": "2024-11-01T10:31:00.000Z",
  "documentHash": "sha256_hash",
  "originalDocumentHash": "original_sha256_hash"
}
```

## 🧪 Testando

### Verificar Assinatura Visual

Abra o PDF assinado e verifique:

- Cada página tem informações das assinaturas no rodapé
- Hash SHA-256 está visível
- Informações de cada signatário estão completas

### Verificar Assinatura Digital

**Adobe Acrobat Reader:**

1. Abra o PDF
2. Painel de Assinaturas (Ctrl+D)
3. Clique na assinatura
4. Verifique o status

**Linha de comando (Poppler):**

```bash
# Instalar poppler-utils
brew install poppler  # macOS
# ou
apt-get install poppler-utils  # Ubuntu

# Verificar assinatura
pdfsig documento-assinado.pdf
```

## 📊 Modelos de Dados

### SignedDocumentVersion

Armazena informação sobre cada versão assinada:

```typescript
{
  id: string;
  signatureRequestId: string;
  documentId: string;
  originalVersionId: string;
  storageFileId: string;
  documentHash: string;      // SHA-256 do PDF final
  hashAlgorithm: 'sha256';
  signaturesCount: number;
  metadata: {
    signers: SignatureMetadata[];
    generatedAt: string;
    originalDocumentHash: string;
  };
}
```

## 🚧 Roadmap

### Fase 1 - Básico ✅

- [x] Assinatura visual com informações dos signatários
- [x] Captura de IP, User Agent, Geolocation
- [x] Hash SHA-256 do documento
- [x] Metadata completo de auditoria

### Fase 2 - Assinatura Digital ⚠️

- [x] Estrutura de assinatura digital
- [ ] Instalação de dependências
- [ ] Configuração de certificado
- [ ] Testes de assinatura digital

### Fase 3 - Produção 📋

- [ ] Certificado ICP-Brasil e-CNPJ A1
- [ ] Timestamp Authority (RFC 3161) para PAdES-T
- [ ] LTV (Long Term Validation) para PAdES-LTA
- [ ] HSM para proteção de certificado

### Fase 4 - Avançado 🔮

- [ ] Suporte a múltiplas autoridades certificadoras
- [ ] Verificação automática de assinaturas
- [ ] API pública de verificação
- [ ] Suporte a certificados A3 (tokens/cartões)

## 🆘 Suporte

### Problemas Comuns

**"PDF signature invalid"**

- Certificado auto-assinado não é confiável por padrão
- Use certificado ICP-Brasil para produção
- Ou adicione o certificado aos certificados confiáveis

**"Cannot find module 'node-signpdf'"**

- Execute: `pnpm add node-signpdf @signpdf/placeholder-plain`
- Descomente os imports no arquivo

**"Certificate not found"**

- Verifique o caminho em `PDF_SIGNATURE_CERTIFICATE_PATH`
- Verifique permissões do arquivo (deve ser legível)

### Logs

O sistema registra logs detalhados em cada etapa:

```
[GenerateSignedDocumentUseCase] Generating signed document for signature request abc-123
[GenerateSignedDocumentUseCase] Downloading original PDF: documents/org-1/file.pdf
[GenerateSignedDocumentUseCase] Adding 3 signatures to PDF document
[GenerateSignedDocumentUseCase] Calculated document hash: 6a7b8c9d...
[GenerateSignedDocumentUseCase] Applying digital cryptographic signature to PDF
[PdfDigitalSignatureService] Starting digital signature process
[PdfDigitalSignatureService] PDF digitally signed successfully
[GenerateSignedDocumentUseCase] Final digitally signed document hash: 8c9d0e1f...
[GenerateSignedDocumentUseCase] Successfully generated signed document version: xyz-789
```

## 📞 Contato

Para questões sobre este módulo, consulte:

- Documentação técnica: `DIGITAL_SIGNATURE_SETUP.md`
- Arquitetura: Este arquivo
- Issues: [Link para seu sistema de issues]
