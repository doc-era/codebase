# Scripts de Utilitários - Doc Era API

Este diretório contém scripts utilitários para configuração e manutenção da aplicação.

## 📜 Scripts Disponíveis

### 🔐 generate-dev-certificate.sh

Gera um certificado digital auto-assinado para desenvolvimento, usado pelo sistema de assinatura digital de PDFs.

#### Uso:

```bash
./scripts/generate-dev-certificate.sh
```

#### O que o script faz:

1. ✅ Verifica se OpenSSL está instalado
2. ✅ Solicita informações do certificado (com valores padrão)
3. ✅ Gera chave privada RSA 2048 bits
4. ✅ Cria certificado auto-assinado (válido por 365 dias)
5. ✅ Converte para formato P12/PFX
6. ✅ Configura permissões de segurança (600)
7. ✅ Oferece adicionar automaticamente ao .env
8. ✅ Exibe próximos passos

#### Parâmetros Interativos:

| Parâmetro   | Padrão                          | Descrição                 |
| ----------- | ------------------------------- | ------------------------- |
| Diretório   | `~/.doc-era/certificates`       | Onde salvar o certificado |
| Senha       | `dev123`                        | Senha do certificado P12  |
| País        | `BR`                            | Código do país            |
| Estado      | `SP`                            | Estado                    |
| Cidade      | `São Paulo`                     | Cidade                    |
| Organização | `Doc Era`                       | Nome da organização       |
| Nome Comum  | `Sistema de Assinatura Digital` | Nome do certificado       |

#### Exemplo de Execução:

```bash
$ ./scripts/generate-dev-certificate.sh

╔════════════════════════════════════════════════════════════╗
║  Gerador de Certificado Digital para Desenvolvimento      ║
║  Sistema de Assinatura Digital - Doc Era                  ║
╚════════════════════════════════════════════════════════════╝

✓ OpenSSL encontrado: OpenSSL 3.1.0

📁 Onde deseja salvar o certificado?
   Padrão: /Users/seu-usuario/.doc-era/certificates
   Pressione Enter para usar o padrão ou digite um caminho:

🔐 Senha do certificado
   Padrão: dev123 (para desenvolvimento)
   Digite uma senha ou pressione Enter para usar a padrão:

ℹ️  Informações do certificado
   (Pressione Enter para usar os valores padrão)

   País (BR):
   Estado (SP):
   Cidade (São Paulo):
   Organização (Doc Era):
   Nome (Sistema de Assinatura Digital):

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🔧 Gerando certificado...
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

→ Gerando chave privada RSA (2048 bits)...
  ✓ Chave privada gerada
→ Gerando certificado auto-assinado (válido por 365 dias)...
  ✓ Certificado gerado
→ Convertendo para formato P12/PFX...
  ✓ Arquivo P12 criado
→ Configurando permissões de segurança...
  ✓ Permissões configuradas (600)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
✅ Certificado gerado com sucesso!
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📋 Informações do Certificado:

   Arquivo:      /Users/seu-usuario/.doc-era/certificates/development.p12
   Senha:        dev123
   Validade:     365 dias
   Organização:  Doc Era
   Nome Comum:   Sistema de Assinatura Digital
```

#### Arquivo .env Gerado:

```env
# Assinatura Digital de PDF
PDF_SIGNATURE_CERTIFICATE_PATH=/Users/seu-usuario/.doc-era/certificates/development.p12
PDF_SIGNATURE_CERTIFICATE_PASSWORD=dev123
PLATFORM_NAME=Doc Era
PLATFORM_CONTACT_EMAIL=contato@docera.com.br
```

#### Após Executar:

1. **Instale as dependências** (se ainda não instalou):

   ```bash
   pnpm add @signpdf/signpdf @signpdf/signer-p12 @signpdf/placeholder-plain
   ```

2. **Reinicie a aplicação**:

   ```bash
   pnpm run start:dev
   ```

3. **Teste a assinatura digital**!

#### Troubleshooting:

**Erro: "OpenSSL não está instalado"**

```bash
# macOS
brew install openssl

# Ubuntu/Debian
sudo apt-get install openssl

# CentOS/RHEL
sudo yum install openssl
```

**Erro: "Permission denied"**

```bash
chmod +x ./scripts/generate-dev-certificate.sh
```

**Certificado não funciona:**

- Verifique se o caminho no .env está correto
- Verifique se a senha está correta
- Teste: `openssl pkcs12 -in caminho/para/development.p12 -noout`

## 🔒 Segurança

### ⚠️ Importante:

- ❌ **NÃO** commite o certificado no Git
- ❌ **NÃO** compartilhe o certificado
- ❌ **NÃO** use certificados de desenvolvimento em produção
- ✅ Mantenha o certificado em local seguro
- ✅ Use senhas diferentes para cada ambiente
- ✅ Rotacione certificados periodicamente

### Gitignore:

Certifique-se de que seu `.gitignore` inclui:

```gitignore
# Certificados
*.p12
*.pfx
*.pem
.doc-era/
```

## 📚 Documentação Relacionada

- **Setup Completo**: `src/modules/organizations/modules/document-signer/DIGITAL_SIGNATURE_SETUP.md`
- **Checklist**: `src/modules/organizations/modules/document-signer/INSTALLATION_CHECKLIST.md`
- **Arquitetura**: `src/modules/organizations/modules/document-signer/README.md`

## 🏭 Produção

Para produção, **não use** este script. Você precisa de um certificado válido:

### Certificado ICP-Brasil e-CNPJ A1

1. **Escolha uma Autoridade Certificadora**:
   - Serpro: https://www.serpro.gov.br/
   - Certisign: https://www.certisign.com.br/
   - Soluti: https://www.soluti.com.br/
   - Valid: https://www.valid.com/

2. **Documentação Necessária**:
   - CNPJ da empresa
   - Documentos do representante legal
   - Comprovante de endereço da empresa

3. **Processo** (3-7 dias úteis):
   - Solicitação online
   - Validação presencial (videoconferência)
   - Emissão do certificado

4. **Custo**: R$ 200-500/ano

5. **Configuração**:
   - Substitua o caminho do certificado no .env
   - Use a senha fornecida pela AC
   - Nunca exponha a senha

## 🆘 Suporte

Em caso de dúvidas:

1. Consulte a documentação em `src/modules/organizations/modules/document-signer/`
2. Verifique o troubleshooting acima
3. Contate o time de desenvolvimento

---

**Versão**: 1.0  
**Última atualização**: Novembro 2024
