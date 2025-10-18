# Sincronização de Produtos do Stripe - Admin

## 📍 Localização

A funcionalidade de sincronização de produtos do Stripe está disponível na página de **Produtos** do painel administrativo:

```
Admin Dashboard > Produtos
URL: /admin/dashboard/products
```

## 🎯 Funcionalidade

Um card de sincronização foi adicionado no topo da página de produtos, permitindo que administradores sincronizem produtos do Stripe com o sistema local.

### Componentes Criados

1. **Hook de API** (`apps/web/src/hooks/api/admin/stripe/use-sync-products.mutation.tsx`)
   - Faz a requisição POST para `/admin/stripe/products/sync`
   - Retorna estatísticas da sincronização
   - Invalida cache de produtos após sucesso

2. **Componente UI** (`apps/web/src/components/admin/stripe/StripeSyncCard.tsx`)
   - Card visual com botão de sincronização
   - Mostra feedback de loading durante o processo
   - Exibe resultados da sincronização:
     - Total de produtos no Stripe
     - Produtos criados
     - Produtos atualizados
   - Tratamento de erros com toast notifications

## 🚀 Como Usar

### 1. Acesse a Página de Produtos

Faça login como admin e navegue até:
```
Admin Dashboard → Produtos
```

### 2. Sincronize os Produtos

Na parte superior da página, você verá o card **"Sincronizar Produtos do Stripe"**:

- Clique no botão **"Sincronizar Produtos"**
- Aguarde o processo (o botão mostrará "Sincronizando...")
- Veja os resultados da sincronização

### 3. Resultados

Após a sincronização, você verá:

```
✓ Produtos sincronizados com sucesso!
  • Total de produtos no Stripe: X
  • Produtos criados: Y
  • Produtos atualizados: Z
```

## 📋 Pré-requisitos

### No Stripe Dashboard

Para cada produto no Stripe, você **DEVE** configurar o campo `metadata.slug`:

1. Acesse [Dashboard do Stripe](https://dashboard.stripe.com/products)
2. Para cada produto:
   - Clique no produto
   - Vá até a seção **Metadata**
   - Adicione:
     - **Key**: `slug`
     - **Value**: slug único (ex: `basic-plan`, `premium-plan`)

**Importante**: O `slug` é usado para fazer o match entre produtos do Stripe e produtos locais.

### Variáveis de Ambiente

Certifique-se de que o backend tem:

```env
STRIPE_SECRET_KEY=sk_test_...  # ou sk_live_...
```

## 🔄 Processo de Sincronização

O processo funciona da seguinte forma:

1. **Busca produtos no Stripe**
   - Apenas produtos ativos são sincronizados
   - Expande informações de preços

2. **Para cada produto do Stripe**:
   - Verifica se existe um produto local com o mesmo `slug` (usando `metadata.slug`)
   - **Se não existir**: Cria um novo produto local
   - **Se existir**: Atualiza preço e informações do Stripe

3. **Atualiza campos**:
   - `stripeProductId` - ID do produto no Stripe
   - `stripePriceId` - ID do preço padrão no Stripe
   - `price` - Valor do preço (em centavos)
   - `currency` - Moeda do preço

## 🎨 Interface

O card de sincronização possui:

### Estado Inicial
```
┌─────────────────────────────────────────┐
│ 🔄 Sincronizar Produtos do Stripe       │
│ Importe produtos do Stripe para o       │
│ sistema local                            │
├─────────────────────────────────────────┤
│ ℹ️ Esta ação irá buscar todos os        │
│   produtos ativos no Stripe...          │
│                                          │
│ [🔄 Sincronizar Produtos]                │
└─────────────────────────────────────────┘
```

### Durante Sincronização
```
┌─────────────────────────────────────────┐
│ 🔄 Sincronizar Produtos do Stripe       │
│ ...                                      │
│ [⏳ Sincronizando...]                    │
│    (botão desabilitado e animado)       │
└─────────────────────────────────────────┘
```

### Após Sucesso
```
┌─────────────────────────────────────────┐
│ 🔄 Sincronizar Produtos do Stripe       │
├─────────────────────────────────────────┤
│ ✓ Produtos sincronizados com sucesso!   │
│   • Total de produtos no Stripe: 5      │
│   • Produtos criados: 2                 │
│   • Produtos atualizados: 3             │
│                                          │
│ [🔄 Sincronizar Produtos]                │
└─────────────────────────────────────────┘
```

## 🔐 Permissões

A página de produtos requer a permissão:
- `products.manage`

O endpoint no backend requer autenticação de admin.

## ⚠️ Notas Importantes

1. **Slug é obrigatório**: Produtos sem `metadata.slug` no Stripe serão ignorados
2. **Produtos inativos**: Apenas produtos ativos no Stripe são sincronizados
3. **Preço padrão**: O primeiro preço ativo do produto é usado como preço padrão
4. **Sincronização manual**: A sincronização deve ser feita manualmente pelo admin
5. **Cache automático**: A lista de produtos é atualizada automaticamente após a sincronização

## 🐛 Troubleshooting

### Erro: "Product requires metadata.slug"

**Causa**: Produto no Stripe não tem o campo `slug` em metadata.

**Solução**:
1. Acesse o produto no Stripe Dashboard
2. Adicione metadata: `slug: "nome-do-produto"`
3. Tente sincronizar novamente

### Erro: "STRIPE_SECRET_KEY is not configured"

**Causa**: Variável de ambiente não configurada no backend.

**Solução**:
1. Adicione `STRIPE_SECRET_KEY` ao `.env` do backend
2. Reinicie o servidor
3. Tente sincronizar novamente

### Produtos não aparecem após sincronização

**Causa**: Produtos podem estar inativos no Stripe ou sem preço.

**Solução**:
1. Verifique se os produtos estão ativos no Stripe
2. Verifique se os produtos têm pelo menos um preço ativo
3. Confira se o `metadata.slug` está configurado
4. Verifique os logs do backend para erros

## 📊 Exemplo de Fluxo Completo

### 1. Configurar Produtos no Stripe

```
Produto 1:
- Nome: "Plano Basic"
- Preço: R$ 29,90/mês
- Metadata: { slug: "basic-plan" }
- Status: Ativo

Produto 2:
- Nome: "Plano Premium"
- Preço: R$ 79,90/mês
- Metadata: { slug: "premium-plan" }
- Status: Ativo
```

### 2. Sincronizar no Admin

1. Acesse `/admin/dashboard/products`
2. Clique em "Sincronizar Produtos"
3. Aguarde confirmação

### 3. Resultado

```
✓ Produtos sincronizados com sucesso!
  • Total de produtos no Stripe: 2
  • Produtos criados: 2
  • Produtos atualizados: 0
```

### 4. Verificar

Os produtos agora aparecem na lista de produtos com:
- Preços do Stripe
- IDs do Stripe vinculados
- Disponíveis para clientes na página de assinatura

## 🔗 Arquivos Relacionados

### Backend
- `apps/api/src/modules/admin/modules/stripe/useCases/syncProducts.useCase.ts`
- `apps/api/src/modules/admin/modules/stripe/controllers/syncProducts.controller.ts`

### Frontend
- `apps/web/src/hooks/api/admin/stripe/use-sync-products.mutation.tsx`
- `apps/web/src/components/admin/stripe/StripeSyncCard.tsx`
- `apps/web/src/app/admin/dashboard/products/page.tsx`

## 📚 Referências

- [Documentação Principal - STRIPE_INTEGRATION.md](./STRIPE_INTEGRATION.md)
- [Stripe Products API](https://stripe.com/docs/api/products)
- [Stripe Prices API](https://stripe.com/docs/api/prices)
- [Stripe Metadata](https://stripe.com/docs/api/metadata)

