# 🚀 Stripe - Guia Rápido de Início

## ⚡ Setup em 5 Minutos

### 1. Configure as Variáveis de Ambiente

**Backend** (`apps/api/.env`):

```env
STRIPE_SECRET_KEY=sk_test_51...
STRIPE_WEBHOOK_SECRET=whsec_...
```

**Frontend** (`apps/web/.env.local`):

```env
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_51...
```

### 2. Execute as Migrations

```bash
cd apps/api
npx sequelize-cli db:migrate
```

### 3. Configure um Produto no Stripe

1. Acesse: https://dashboard.stripe.com/test/products
2. Clique em "Add product"
3. Preencha:
   - **Name**: Plano Básico
   - **Description**: Descrição do plano
   - **Pricing**: R$ 29,90 / month
4. Role até **Metadata** e adicione:
   - **Key**: `slug`
   - **Value**: `basic-plan`
5. Clique em "Save product"

### 4. Sincronize os Produtos

1. Inicie a aplicação:

   ```bash
   # Terminal 1 - Backend
   cd apps/api && pnpm dev

   # Terminal 2 - Frontend
   cd apps/web && pnpm dev
   ```

2. Faça login como admin
3. Acesse: http://localhost:3000/admin/dashboard/products
4. Clique em "Sincronizar Produtos"
5. ✅ Produtos importados!

### 5. Teste o Fluxo de Assinatura

1. Faça login como cliente
2. Acesse: http://localhost:3000/dashboard/[orgId]/settings/subscription
3. Clique em "Adicionar" em um produto
4. Role para baixo e preencha os dados do cartão de teste:
   ```
   Número: 4242 4242 4242 4242
   Validade: Qualquer data futura (ex: 12/25)
   CVC: Qualquer 3 dígitos (ex: 123)
   CEP: Qualquer (ex: 12345)
   ```
5. Clique em "Ativar Assinatura"
6. ✅ Assinatura ativada!

## 🧪 Cartões de Teste do Stripe

### Cartões que Funcionam

```
# Sucesso
4242 4242 4242 4242

# Sucesso com 3D Secure
4000 0025 0000 3155

# Requer autenticação
4000 0027 6000 3184
```

### Cartões que Falham

```
# Cartão recusado
4000 0000 0000 0002

# Fundos insuficientes
4000 0000 0000 9995
```

[Mais cartões de teste](https://stripe.com/docs/testing)

## 🔧 Teste Webhooks Localmente

```bash
# Instale o Stripe CLI
brew install stripe/stripe-brew/stripe

# Login
stripe login

# Escute webhooks
stripe listen --forward-to localhost:3001/organizations/stripe/webhook

# Copie o webhook secret que aparece e adicione ao .env:
# STRIPE_WEBHOOK_SECRET=whsec_...
```

## 📊 Verificar no Stripe Dashboard

Após ativar uma assinatura:

1. **Customers**: https://dashboard.stripe.com/test/customers
   - Verá o cliente criado
2. **Subscriptions**: https://dashboard.stripe.com/test/subscriptions
   - Verá a assinatura com trial period
3. **Events**: https://dashboard.stripe.com/test/events
   - Verá os eventos disparados

## 🐛 Troubleshooting Rápido

### Erro: "STRIPE_SECRET_KEY is not configured"

```bash
# Verifique se a variável está no .env do backend
echo $STRIPE_SECRET_KEY
```

### Erro: "Stripe não está carregado ainda"

```bash
# Verifique se NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY está configurado
# e se começa com pk_test_
```

### Produtos não aparecem após sync

```bash
# Verifique se o produto tem metadata.slug no Stripe
# Verifique se o produto está ativo
# Verifique se o produto tem pelo menos um preço
```

### Webhook não funciona

```bash
# Use o Stripe CLI para testar localmente
stripe listen --forward-to localhost:3001/organizations/stripe/webhook

# Ou teste manualmente
stripe trigger customer.subscription.created
```

## 📝 Comandos Úteis

```bash
# Ver logs do Stripe CLI
stripe listen --forward-to localhost:3001/organizations/stripe/webhook

# Disparar evento manualmente
stripe trigger customer.subscription.created

# Ver último evento
stripe events list --limit 1

# Ver detalhes de uma assinatura
stripe subscriptions retrieve sub_xxxx

# Ver detalhes de um cliente
stripe customers retrieve cus_xxxx
```

## 🎯 Checklist de Teste

- [ ] Backend rodando na porta 3001
- [ ] Frontend rodando na porta 3000
- [ ] Variáveis de ambiente configuradas
- [ ] Migrations executadas
- [ ] Produto criado no Stripe com metadata.slug
- [ ] Produtos sincronizados no admin
- [ ] Login como cliente funciona
- [ ] Produtos aparecem na página de assinatura
- [ ] Adicionar produto funciona
- [ ] Formulário de cartão aparece
- [ ] Cartão de teste aceito
- [ ] Assinatura ativada com sucesso
- [ ] Subscription aparece no Stripe Dashboard
- [ ] Webhooks funcionando (opcional para teste local)

## 🎉 Tudo Funcionando?

Se todos os itens acima estão ✅, sua integração está pronta!

### Próximos Passos:

1. **Desenvolvimento**: Continue testando com cartões de teste
2. **Staging**: Configure com chaves de teste em ambiente de staging
3. **Produção**: Troque para chaves live (`sk_live_`, `pk_live_`)

## 📚 Documentação Completa

- [STRIPE_INTEGRATION.md](./STRIPE_INTEGRATION.md) - Guia detalhado
- [STRIPE_ADMIN_SYNC.md](./STRIPE_ADMIN_SYNC.md) - Sincronização
- [STRIPE_IMPLEMENTATION_COMPLETE.md](./STRIPE_IMPLEMENTATION_COMPLETE.md) - Status completo

## 💡 Dicas

1. **Sempre use chaves de teste** em desenvolvimento
2. **Nunca commit chaves secretas** no código
3. **Use o Stripe CLI** para testar webhooks localmente
4. **Verifique o Dashboard** após cada ação
5. **Leia os logs** se algo não funcionar

---

**Tempo estimado de setup**: 5-10 minutos  
**Dificuldade**: ⭐⭐ (Fácil)
