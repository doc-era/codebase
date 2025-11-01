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
import { PdfDigitalSignatureService } from './services/pdf-digital-signature.service';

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

## Próximos Passos

1. ✅ Implementar assinatura digital básica
2. ⏳ Adicionar suporte a múltiplas assinaturas
3. ⏳ Implementar validação/verificação completa
4. ⏳ Adicionar timestamp authority (RFC 3161) para PAdES-T
5. ⏳ Suporte a LTV (Long Term Validation) para PAdES-LTA

## Referências

- [ICP-Brasil - Manual de Certificação](https://www.gov.br/iti/pt-br/assuntos/icp-brasil)
- [PAdES Standard - ETSI](https://www.etsi.org/deliver/etsi_ts/102700_102799/10277804/01.01.02_60/ts_10277804v010102p.pdf)
- [Node-SignPDF Documentation](https://github.com/vbuch/node-signpdf)
- [Medida Provisória 2.200-2/2001](http://www.planalto.gov.br/ccivil_03/mpv/antigas_2001/2200-2.htm) - Base legal ICP-Brasil

