# Guia de Deploy - Assinaturas Digitais

Este guia descreve como fazer o deploy da funcionalidade de assinaturas digitais em produção, incluindo a configuração segura do certificado digital da plataforma.

## 📋 Pré-requisitos

### 1. Certificado Digital P12/PFX

Você precisa de um certificado digital válido no formato P12 (PKCS#12) ou PFX. Para produção no Brasil:

**Recomendado: Certificado ICP-Brasil e-CNPJ A1**

- **Tipo**: e-CNPJ A1 (arquivo digital)
- **Validade**: Geralmente 1 ano
- **Custo**: R$ 200-500/ano
- **Fornecedores**: Serpro, Certisign, Soluti, Valid, etc.
- **Validade Jurídica**: Reconhecido pela legislação brasileira

**Para Desenvolvimento/Testes:**

Você pode usar um certificado auto-assinado (veja [INSTALLATION_CHECKLIST.md](./INSTALLATION_CHECKLIST.md)).

### 2. Ferramentas Necessárias

- AWS CLI configurado com credenciais válidas
- Acesso ao Secrets Manager do ambiente
- Permissões para atualizar ECS services
- Terraform (se for aplicar mudanças de infraestrutura)

## 🚀 Processo de Deploy

### Passo 1: Preparar o Certificado

Antes de fazer upload, valide o certificado localmente:

```bash
# Verificar informações do certificado
openssl pkcs12 -in certificate.p12 -nokeys -clcerts | openssl x509 -noout -subject -issuer -dates

# Testar se a senha está correta
openssl pkcs12 -in certificate.p12 -passin pass:SUA_SENHA -noout
```

### Passo 2: Upload do Certificado para AWS Secrets Manager

Use o script automatizado para fazer upload seguro:

```bash
cd apps/api

# Para ambiente de homologação (HML)
./scripts/upload-certificate-to-secrets.sh \
  --file /path/to/certificate.p12 \
  --password "SUA_SENHA_SEGURA" \
  --environment hml

# Para ambiente de produção (PRD)
./scripts/upload-certificate-to-secrets.sh \
  --file /path/to/certificate.p12 \
  --password "SUA_SENHA_SEGURA" \
  --environment prd \
  --platform-name "Nome da Sua Empresa" \
  --platform-email "contato@suaempresa.com.br"
```

**O script irá:**
1. ✅ Validar o certificado e senha
2. ✅ Mostrar informações do certificado (validade, emissor, etc.)
3. ✅ Converter para base64
4. ✅ Fazer upload para AWS Secrets Manager
5. ✅ Exibir próximos passos

### Passo 3: Verificar o Secret no AWS

Confirme que o certificado foi carregado corretamente:

```bash
# Via AWS CLI
aws secretsmanager get-secret-value \
  --secret-id docera-hml-api-secrets \
  --region us-east-1 \
  --query 'SecretString' \
  --output text | jq -r '.PDF_SIGNATURE_CERTIFICATE_BASE64' | head -c 50

# Deve exibir os primeiros caracteres do certificado em base64
```

Ou acesse o AWS Console:
- Secrets Manager → docera-hml-api-secrets
- Verifique os campos:
  - `PDF_SIGNATURE_CERTIFICATE_BASE64` (deve ter conteúdo)
  - `PDF_SIGNATURE_CERTIFICATE_PASSWORD` (deve ter conteúdo)
  - `PLATFORM_NAME` (nome da plataforma)
  - `PLATFORM_CONTACT_EMAIL` (email de contato)

### Passo 4: Aplicar Mudanças do Terraform (Primeira Vez)

⚠️ **Apenas necessário na primeira vez** que você configurar assinaturas digitais:

```bash
cd terraform/environments/hml

# Revisar mudanças
terraform plan

# Aplicar mudanças (adiciona novos secrets na task definition)
terraform apply
```

Isso irá atualizar a task definition para injetar os secrets do certificado como variáveis de ambiente.

### Passo 5: Force New Deployment do ECS Service

Para que as mudanças entrem em vigor, force um novo deployment:

```bash
# Homologação
aws ecs update-service \
  --cluster docera-hml-cluster \
  --service docera-hml-api \
  --force-new-deployment \
  --region us-east-1

# Produção
aws ecs update-service \
  --cluster docera-prd-cluster \
  --service docera-prd-api \
  --force-new-deployment \
  --region us-east-1
```

### Passo 6: Monitorar o Deployment

Acompanhe o deployment em tempo real:

```bash
# Ver status do serviço
aws ecs describe-services \
  --cluster docera-hml-cluster \
  --services docera-hml-api \
  --region us-east-1 \
  --query 'services[0].deployments'

# Ver logs em tempo real
aws logs tail /ecs/docera-hml/api --follow --region us-east-1
```

**Procure por estas mensagens nos logs:**

- ✅ `📜 Platform certificate detected (via base64 env var)`
- ✅ `Loaded platform certificate from base64 env var`
- ✅ `▶️  Starting application...`

### Passo 7: Testar Assinatura Digital

Teste a funcionalidade de assinatura:

1. Acesse a aplicação
2. Crie um documento de teste
3. Solicite assinatura
4. Assine o documento
5. Gere o documento assinado
6. Baixe o PDF assinado
7. Verifique a assinatura digital no Adobe Acrobat Reader:
   - Abra o PDF
   - Clique no painel de assinaturas
   - Verifique se aparece "Assinado digitalmente"

## 🔄 Rotação de Certificado

Certificados ICP-Brasil expiram anualmente. Para renovar:

### 1. Obter Novo Certificado

- Compre/renove o certificado com a Autoridade Certificadora
- Faça download do novo certificado P12

### 2. Upload do Novo Certificado

```bash
./scripts/upload-certificate-to-secrets.sh \
  --file /path/to/new-certificate.p12 \
  --password "NOVA_SENHA" \
  --environment prd
```

### 3. Force New Deployment

```bash
aws ecs update-service \
  --cluster docera-prd-cluster \
  --service docera-prd-api \
  --force-new-deployment \
  --region us-east-1
```

### 4. Verificar

- Monitore os logs
- Teste uma nova assinatura
- Confirme que o novo certificado aparece no PDF

## 🔐 Segurança

### Boas Práticas

✅ **FAÇA:**
- Use certificados ICP-Brasil em produção
- Mantenha senhas fortes e únicas
- Configure alertas para expiração de certificado
- Faça backup do certificado em local seguro
- Rotacione certificados antes da expiração
- Use Secrets Manager para armazenamento
- Restrinja acesso ao Secrets Manager via IAM

❌ **NÃO FAÇA:**
- Commitar certificados no Git
- Usar certificados auto-assinados em produção
- Compartilhar senhas de certificado
- Deixar certificados expirados em uso
- Armazenar certificados em texto plano
- Usar o mesmo certificado em múltiplos ambientes

### Rotação Automática (Opcional)

Configure alertas para expiração:

```bash
# CloudWatch Alarm (exemplo)
aws cloudwatch put-metric-alarm \
  --alarm-name "certificate-expiring-soon" \
  --alarm-description "Alert when certificate is expiring in 30 days" \
  --metric-name DaysUntilExpiry \
  --namespace CertificateManager \
  --statistic Maximum \
  --period 86400 \
  --threshold 30 \
  --comparison-operator LessThanThreshold
```

## 🐛 Troubleshooting

### Problema: "Certificate not configured"

**Sintomas:**
- Erro ao tentar assinar documento
- Logs mostram: `PDF digital signature certificate not configured`

**Solução:**
```bash
# Verificar se o secret existe
aws secretsmanager get-secret-value \
  --secret-id docera-hml-api-secrets \
  --region us-east-1 \
  --query 'SecretString' | jq -r '.PDF_SIGNATURE_CERTIFICATE_BASE64' | wc -c

# Se retornar 0 ou erro, faça upload do certificado novamente
```

### Problema: "Invalid base64 certificate format"

**Sintomas:**
- Container inicia mas não consegue assinar
- Logs mostram erro ao decodificar base64

**Solução:**
```bash
# Re-upload do certificado
./scripts/upload-certificate-to-secrets.sh \
  --file /path/to/certificate.p12 \
  --password "SENHA" \
  --environment hml
```

### Problema: "Failed to read certificate. Check if password is correct"

**Sintomas:**
- Upload do certificado falha
- Erro ao validar certificado

**Solução:**
- Verifique se a senha está correta
- Teste localmente com openssl:
  ```bash
  openssl pkcs12 -in certificate.p12 -passin pass:SUA_SENHA -noout
  ```

### Problema: Tasks não iniciam após deployment

**Sintomas:**
- ECS tasks param de iniciar
- Health checks falham

**Solução:**
```bash
# Ver motivo da falha
aws ecs describe-tasks \
  --cluster docera-hml-cluster \
  --tasks $(aws ecs list-tasks --cluster docera-hml-cluster --service docera-hml-api --query 'taskArns[0]' --output text) \
  --region us-east-1 \
  --query 'tasks[0].stoppedReason'

# Verificar logs
aws logs tail /ecs/docera-hml/api --since 5m --region us-east-1
```

### Problema: Assinatura não aparece no PDF

**Sintomas:**
- PDF é gerado mas sem assinatura digital
- Não há erro nos logs

**Solução:**
1. Verifique se o certificado está configurado
2. Confirme que `PDF_SIGNATURE_CERTIFICATE_PASSWORD` está correto
3. Teste com certificado local primeiro
4. Verifique logs para mensagem "Loaded platform certificate"

## 📞 Suporte

Se encontrar problemas:

1. Verifique os logs do CloudWatch
2. Confirme que o secret está configurado corretamente
3. Teste o certificado localmente antes de fazer upload
4. Consulte a documentação das bibliotecas:
   - [@signpdf/signpdf](https://github.com/vbuch/node-signpdf)
   - [ICP-Brasil](https://www.gov.br/iti/pt-br/assuntos/icp-brasil)

## 📚 Documentação Relacionada

- [DIGITAL_SIGNATURE_SETUP.md](./DIGITAL_SIGNATURE_SETUP.md) - Setup inicial
- [INSTALLATION_CHECKLIST.md](./INSTALLATION_CHECKLIST.md) - Checklist de instalação
- [IMPLEMENTATION_SUMMARY.md](./IMPLEMENTATION_SUMMARY.md) - Visão geral da implementação
- [Terraform README](../../terraform/README.md) - Infraestrutura

---

**Última atualização**: 2024  
**Mantido por**: DevOps Team

