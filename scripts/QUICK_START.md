# 🚀 Quick Start - Scripts de Deploy

## 🎯 Workflow Completo de Deploy

Após push de novas imagens no ECR (via GitHub Actions):

```bash
# 1. Atualizar serviços ECS (API + Web)
./scripts/update-services.sh hml

# 2. Executar migrations (se necessário)
./scripts/run-migrations.sh hml
```

Pronto! Seu deploy está completo. 🎉

---

## 📝 Scripts Disponíveis

### 🔄 Update Services (Atualizar Aplicação)

**Para que serve:** Atualizar API e/ou Web com novas versões.

```bash
# Atualizar todos (API + Web)
./scripts/update-services.sh hml

# Apenas API
./scripts/update-services.sh hml --services api

# Apenas Web
./scripts/update-services.sh hml --services web
```

**O que faz:**

1. ✅ Força novo deployment dos serviços
2. ✅ Puxa novas imagens do ECR
3. ✅ Verifica health checks
4. ✅ Faz rollback automático se falhar

**Documentação:** [UPDATE_SERVICES.md](./UPDATE_SERVICES.md)

---

### 🚀 Run Migrations (Executar Migrations)

**Para que serve:** Executar migrations de banco de dados.

```bash
# Executar migrations em HML
./scripts/run-migrations.sh hml
```

**O que faz:**

1. ✅ Auto-detecta configuração de rede
2. ✅ Executa migrations no ECS
3. ✅ Mostra logs em tempo real
4. ✅ Indica sucesso ou falha

**Documentação:** [README.md](./README.md)

---

## Primeiros Passos

### 1. Após Deploy Inicial

```bash
# Depois de terraform apply e push de imagens
cd scripts
chmod +x run-migrations.sh  # Apenas primeira vez
./run-migrations.sh hml
```

### 2. Atualizações Subsequentes

```bash
# Quando fizer deploy de novas migrations
./scripts/run-migrations.sh hml
```

---

## Comandos Úteis

```bash
# Ver ajuda completa
./scripts/run-migrations.sh --help

# Executar em PRD
./scripts/run-migrations.sh prd

# Aumentar timeout para migrations grandes
./scripts/run-migrations.sh hml --timeout 900

# Ver apenas resultado (sem logs em tempo real)
./scripts/run-migrations.sh hml --follow-logs false
```

---

## Troubleshooting Rápido

### ❌ "AWS CLI não encontrado"

```bash
brew install awscli
```

### ❌ "Credenciais AWS não configuradas"

```bash
aws configure
# ou
aws sso login
```

### ❌ "VPC não encontrada"

Execute com config manual (pegue IDs do Terraform output):

```bash
./run-migrations.sh hml \
  --subnets subnet-xxx,subnet-yyy \
  --security-group sg-zzz
```

---

## 📖 Documentação Completa

Ver [README.md](./README.md) para:

- Todas as opções disponíveis
- Exemplos avançados
- Troubleshooting detalhado
- Permissões necessárias
- Integração com CI/CD

---

**Dica**: Adicione um alias no seu `.zshrc` ou `.bashrc`:

```bash
alias migrate-hml='cd ~/seu-projeto && ./scripts/run-migrations.sh hml'
alias migrate-prd='cd ~/seu-projeto && ./scripts/run-migrations.sh prd'
```

Então basta rodar:

```bash
migrate-hml
```

🎉 Simples assim!
