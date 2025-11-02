# ✅ Checklist de Instalação - Assinatura Digital

## 🎯 Quick Start (5 minutos)

### ☐ Passo 1: Instalar dependências NPM

```bash
cd apps/api
pnpm add @signpdf/signpdf @signpdf/signer-p12 @signpdf/placeholder-plain
```

### ☐ Passo 2: Gerar certificado de desenvolvimento

**Opção A - Script Automatizado (Recomendado):**

```bash
# Execute o script gerador
cd apps/api
./scripts/generate-dev-certificate.sh

# O script irá:
# - Criar o certificado automaticamente
# - Configurar permissões
# - Adicionar ao .env (opcional)
# - Exibir próximos passos
```

**Opção B - Manual:**

```bash
# Execute este script completo
cd /tmp

# Gerar chave privada
openssl genrsa -out private.key 2048

# Gerar certificado auto-assinado (válido por 1 ano)
openssl req -new -x509 -key private.key -out certificate.crt -days 365 \
  -subj "/C=BR/ST=SP/L=SaoPaulo/O=DocEra/CN=Sistema de Assinatura Digital"

# Converter para P12 (use senha simples para dev)
openssl pkcs12 -export -out certificate.p12 \
  -inkey private.key \
  -in certificate.crt \
  -name "Certificado Desenvolvimento" \
  -passout pass:dev123

# Mover para local seguro
mkdir -p ~/.doc-era/certificates
mv certificate.p12 ~/.doc-era/certificates/development.p12
chmod 600 ~/.doc-era/certificates/development.p12

# Limpar arquivos temporários
rm private.key certificate.crt

echo "✅ Certificado criado em: ~/.doc-era/certificates/development.p12"
echo "📝 Senha: dev123"
```

### ☐ Passo 3: Configurar variáveis de ambiente

Adicione no arquivo `.env` (ou `.env.local`):

```env
# ==================================
# Assinatura Digital de PDF
# ==================================
PDF_SIGNATURE_CERTIFICATE_PATH=/Users/SEU_USUARIO/.doc-era/certificates/development.p12
PDF_SIGNATURE_CERTIFICATE_PASSWORD=dev123
PLATFORM_NAME=Doc Era
PLATFORM_CONTACT_EMAIL=contato@docera.com.br
```

**⚠️ IMPORTANTE:** Substitua `/Users/SEU_USUARIO/` pelo seu caminho real!

Para descobrir seu usuário:

```bash
echo $HOME
```

**💡 Dica:** Se você usou o script automatizado (Passo 2, Opção A), estas variáveis já podem estar no seu .env!

### ☐ Passo 4: Reiniciar a aplicação

```bash
# Parar a aplicação (Ctrl+C se estiver rodando)
# Iniciar novamente
pnpm run start:dev
```

### ☐ Passo 5: Testar

Crie uma solicitação de assinatura e assine o documento. Verifique os logs:

```
✅ Logs esperados:
[GenerateSignedDocumentUseCase] Applying digital cryptographic signature to PDF
[PdfDigitalSignatureService] Starting digital signature process
[PdfDigitalSignatureService] PDF digitally signed successfully

❌ Se ver estes logs, algo está errado:
[PdfDigitalSignatureService] PDF digital signature certificate not configured
[PdfDigitalSignatureService] Digital signature skipped - dependencies not installed yet
```

---

## 🔍 Verificação

### Verificar se funcionou:

1. **Baixe o PDF assinado**
2. **Abra no Adobe Acrobat Reader**
3. **Procure pelo ícone de assinatura** (geralmente no topo ou painel lateral)
4. **Clique na assinatura**

Você deverá ver:

- ✅ "Signed and all signatures are valid"
- ⚠️ "Signature is valid but identity is unknown" (normal para certificados self-signed)

### Alternativa: Verificação via linha de comando

```bash
# macOS
brew install poppler

# Verificar assinatura
pdfsig documento-assinado.pdf

# Output esperado:
# Digital Signature Info of: documento-assinado.pdf
# Signature #1:
#   - Signer Certificate:
#     - Subject: CN=Sistema de Assinatura Digital, O=MinhaEmpresa, ...
#   - Signature Validation: Valid
```

---

## 🚨 Troubleshooting

### Erro: "Cannot find module '@signpdf/signer-p12'"

```bash
# Solução:
cd apps/api
pnpm add @signpdf/signpdf @signpdf/signer-p12 @signpdf/placeholder-plain

# Verificar instalação:
pnpm list | grep signpdf
# Deve mostrar: @signpdf/signpdf, @signpdf/signer-p12 e @signpdf/placeholder-plain
```

### Erro: "Certificate not found" ou "ENOENT"

```bash
# Verificar se o arquivo existe:
ls -la ~/certificates/certificate.p12

# Se não existir, volte ao Passo 2
# Se existir, verifique o caminho no .env

# Teste de leitura:
cat ~/certificates/certificate.p12 > /dev/null && echo "✅ Arquivo legível"
```

### Erro: "Invalid password" ou "MAC verification failed"

```bash
# A senha está errada. Para verificar:
openssl pkcs12 -in ~/certificates/certificate.p12 -noout

# Se pedir senha, digite: dev123
# Se funcionar, o certificado está OK
# Verifique se a senha no .env está correta
```

### Logs dizem "certificate not configured"

```bash
# Verifique as variáveis de ambiente:
# No terminal onde roda a aplicação:
node -e "require('dotenv').config(); console.log(process.env.PDF_SIGNATURE_CERTIFICATE_PATH)"

# Deve imprimir o caminho completo
# Se imprimir 'undefined', o .env não está sendo carregado
```

### PDF assinado mas "signature invalid"

Isto é **NORMAL** para certificados auto-assinados em desenvolvimento!

Para produção, você precisa de um certificado **ICP-Brasil**.

---

## 📋 Checklist Completo

Marque conforme completar:

- [ ] Dependências NPM instaladas (`@signpdf/signpdf`, `@signpdf/signer-p12`, `@signpdf/placeholder-plain`)
- [ ] Certificado P12 gerado e salvo em `~/.doc-era/certificates/development.p12`
- [ ] Permissões corretas no certificado (600)
- [ ] Variáveis de ambiente configuradas no `.env`
- [ ] Caminho do certificado atualizado com seu usuário (se necessário)
- [ ] Aplicação reiniciada
- [ ] Teste realizado com sucesso
- [ ] PDF assinado baixado e verificado
- [ ] Assinatura digital validada no Adobe Reader ou via `pdfsig`

---

## 🎓 Próximos Passos

### Para Produção:

1. **Obter certificado ICP-Brasil e-CNPJ A1**
   - Custo: ~R$ 200-500/ano
   - Autoridades: Serpro, Certisign, Soluti
   - Tempo: 3-7 dias úteis

2. **Substituir certificado de desenvolvimento**
   - Mover certificado ICP-Brasil para local seguro
   - Atualizar `PDF_SIGNATURE_CERTIFICATE_PATH`
   - Atualizar senha em `PDF_SIGNATURE_CERTIFICATE_PASSWORD`

3. **Segurança:**
   - Usar variáveis de ambiente do servidor (não .env commitado)
   - Considerar HSM para chaves de produção
   - Implementar rotação de certificados

4. **Compliance:**
   - Adicionar Timestamp Authority (PAdES-T)
   - Implementar LTV para PAdES-LTA
   - Documentar procedimentos de auditoria

📚 Leia: [DIGITAL_SIGNATURE_SETUP.md](./DIGITAL_SIGNATURE_SETUP.md) para detalhes

---

## ✅ Tudo Funcionando?

Se completou todos os passos e o sistema está funcionando:

🎉 **Parabéns!** Você agora tem:

- ✅ Assinaturas visuais com informações completas
- ✅ Assinaturas digitais criptográficas
- ✅ Trilha de auditoria completa (IP, User Agent, Geolocation)
- ✅ Hash SHA-256 para integridade
- ✅ Metadata rico para compliance

Seu sistema de assinatura digital está **pronto para desenvolvimento**!

Para produção, siga os próximos passos acima.
