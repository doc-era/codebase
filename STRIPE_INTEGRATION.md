# Integração Stripe - Guia de Implementação

## ✅ Concluído

### Backend

- [x] Migrations criadas (produtos e assinaturas com campos Stripe)
- [x] Models atualizados (`Product`, `Subscription`)
- [x] Enum `PaymentProvider` com suporte a Stripe
- [x] Módulo Admin com sync de produtos
- [x] Módulo Organizations com gerenciamento de assinaturas
- [x] Webhook handler para eventos do Stripe
- [x] Use cases implementados:
  - `syncProducts` - Sincronizar produtos do Stripe
  - `listAvailableProducts` - Listar produtos com preços
  - `createStripeSubscription` - Ativar assinatura com trial period
  - `updateStripeSubscription` - Adicionar/remover produtos
  - `syncStripeSubscription` - Sincronizar status via webhooks

### Frontend

- [x] API hooks criados
- [x] Componente `StripeProductsManager` - Gerenciar produtos
- [x] Componente `ActivateSubscriptionCard` - Card de ativação com Stripe Elements
- [x] Página de assinatura atualizada
- [x] Stripe Elements integrado
- [x] StripeProvider configurado
- [x] Dependências instaladas (@stripe/react-stripe-js, @stripe/stripe-js)

## 🔧 Próximos Passos

### 1. Executar Migrations

```bash
cd apps/api
npx sequelize-cli db:migrate
```

### 2. Configurar Variáveis de Ambiente

Adicione ao `.env` do backend:

```env
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
```

Adicione ao `.env.local` do frontend:

```env
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...
```

### 3. Sincronizar Produtos do Stripe

Como admin, faça uma requisição POST para sincronizar produtos:

```bash
POST /admin/stripe/products/sync
Authorization: Bearer {admin_token}
```

Ou através do dashboard admin (se implementar uma interface).

**Importante:** Certifique-se de que os produtos no Stripe tenham o campo `metadata.slug` configurado, pois ele é usado para fazer o match com os produtos locais.

### 4. ~~Instalar Dependências do Stripe no Frontend~~ ✅ CONCLUÍDO

```bash
cd apps/web
pnpm add @stripe/react-stripe-js @stripe/stripe-js
```

### 5. ~~Configurar Stripe Elements~~ ✅ CONCLUÍDO

#### 5.1. ~~Criar Provider do Stripe~~ ✅

Arquivo criado: `apps/web/src/components/providers/StripeProvider.tsx`:

```tsx
"use client";

import { loadStripe } from "@stripe/stripe-js";
import { Elements } from "@stripe/react-stripe-js";
import { ReactNode } from "react";

const stripePromise = loadStripe(
  process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!
);

export function StripeProvider({ children }: { children: ReactNode }) {
  return <Elements stripe={stripePromise}>{children}</Elements>;
}
```

#### 5.2. ~~Adicionar ao Provider Principal~~ ✅

Atualizado: `apps/web/src/components/providers.tsx`:

```tsx
import { StripeProvider } from "./StripeProvider";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <OrganizationProvider>
        <StripeProvider>
          {children}
          <ReactQueryDevtools initialIsOpen={false} />
        </StripeProvider>
      </OrganizationProvider>
    </QueryClientProvider>
  );
}
```

#### 5.3. ~~Implementar Coleta de Método de Pagamento~~ ✅

Implementado: `apps/web/src/components/stripe/ActivateSubscriptionCard.tsx`:

```tsx
import { useStripe, useElements, CardElement } from "@stripe/react-stripe-js";

// Adicione o CardElement no render
<CardElement
  options={{
    style: {
      base: {
        fontSize: "16px",
        color: "#424770",
        "::placeholder": {
          color: "#aab7c4",
        },
      },
    },
  }}
/>;

// Implemente o handler completo
const handleActivateSubscription = async () => {
  if (!stripe || !elements) return;

  setIsProcessing(true);
  try {
    const cardElement = elements.getElement(CardElement);
    if (!cardElement) throw new Error("Card element not found");

    // Criar payment method
    const { paymentMethod, error } = await stripe.createPaymentMethod({
      type: "card",
      card: cardElement,
    });

    if (error) throw new Error(error.message);

    // Ativar subscription
    const result = await activateSubscription.mutateAsync({
      organizationId: orgId,
      paymentMethodId: paymentMethod.id,
    });

    // Confirmar pagamento se necessário (3D Secure)
    if (result.clientSecret) {
      const { error: confirmError } = await stripe.confirmCardPayment(
        result.clientSecret
      );

      if (confirmError) throw new Error(confirmError.message);
    }

    toast({
      title: "Sucesso",
      description: "Assinatura ativada com sucesso!",
    });
  } catch (error: any) {
    toast({
      title: "Erro",
      description: error.message || "Erro ao ativar assinatura",
      variant: "destructive",
    });
  } finally {
    setIsProcessing(false);
  }
};
```

### 6. Configurar Webhook do Stripe

#### 6.1. Desenvolvimento Local

Use o Stripe CLI para testar webhooks localmente:

```bash
stripe listen --forward-to localhost:3001/organizations/stripe/webhook
```

Copie o webhook secret que aparece e adicione ao `.env`:

```env
STRIPE_WEBHOOK_SECRET=whsec_...
```

#### 6.2. Produção

No [Dashboard do Stripe](https://dashboard.stripe.com/webhooks):

1. Adicione um endpoint: `https://seu-dominio.com/organizations/stripe/webhook`
2. Selecione os eventos:
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `customer.subscription.trial_will_end`
   - `invoice.payment_succeeded`
   - `invoice.payment_failed`
3. Copie o webhook secret e adicione ao `.env` de produção

### 7. Criar Produtos no Stripe

Para cada produto no seu sistema:

1. Acesse o [Dashboard do Stripe](https://dashboard.stripe.com/products)
2. Crie um produto
3. Adicione um preço (mensal ou anual)
4. **Importante**: Na seção Metadata, adicione:
   - Key: `slug`
   - Value: o slug do produto no seu sistema (ex: `basic-plan`, `premium-plan`)

Depois, execute o sync de produtos (passo 3).

## 🎯 Fluxo de Uso

### Para o Cliente:

1. **Período de Trial**:
   - Cliente tem 30 dias de trial (ou configurado)
   - Pode adicionar/remover produtos durante o trial
   - Não há cobrança até o fim do trial

2. **Adicionar Produtos**:
   - Acessa `/dashboard/{orgId}/settings/subscription`
   - Vê todos os produtos disponíveis
   - Clica em "Adicionar" nos produtos desejados
   - Produtos são adicionados à assinatura local

3. **Ativar Assinatura** (antes do trial acabar):
   - Clica em "Adicionar Método de Pagamento"
   - Insere dados do cartão
   - Sistema cria subscription no Stripe com trial_end = tempo restante
   - Cartão não é cobrado até o fim do trial

4. **Gerenciar Produtos** (após ativação):
   - Pode adicionar/remover produtos a qualquer momento
   - Mudanças são refletidas no Stripe imediatamente
   - Proration é calculado automaticamente pelo Stripe

### Para o Admin:

1. **Sincronizar Produtos**:
   - POST `/admin/stripe/products/sync`
   - Sistema busca produtos do Stripe
   - Cria produtos locais se não existirem (baseado em `metadata.slug`)
   - Atualiza preços existentes

## 🔍 Estrutura de Dados

### Product

```typescript
{
  id: string;
  name: string;
  slug: string;
  stripeProductId: string;
  stripePriceId: string;
  price: number;
  currency: string;
  isAvailable: boolean;
}
```

### Subscription

```typescript
{
  id: string;
  organizationId: string;
  status: SubscriptionStatus;
  paymentProvider: "stripe" | "pagarme";
  providerSubscriptionId: string;
  stripeCustomerId: string;
  trialEndsAt: Date;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
}
```

### SubscriptionProduct

```typescript
{
  id: string;
  subscriptionId: string;
  productId: string;
  addedAt: Date;
  removedAt: Date | null;
}
```

## 📝 Notas Importantes

1. **Trial Period**: O trial period é calculado baseado no `trialEndsAt` da assinatura local
2. **Sincronização**: Produtos devem ter `metadata.slug` no Stripe para sincronização
3. **Proration**: O Stripe calcula proration automaticamente ao adicionar/remover produtos
4. **Webhooks**: Use webhooks para manter o status sincronizado
5. **Testes**: Use o modo test do Stripe para desenvolvimento

## 🐛 Troubleshooting

### Erro "Product not found"

- Verifique se o produto tem `stripePriceId` configurado
- Execute o sync de produtos

### Erro "Subscription not active in Stripe"

- Verifique se a subscription foi criada no Stripe
- Verifique o `paymentProvider` e `providerSubscriptionId`

### Webhook não está funcionando

- Verifique o `STRIPE_WEBHOOK_SECRET`
- Use `stripe listen` para testar localmente
- Verifique os logs do backend

## 📚 Referências

- [Stripe Documentation](https://stripe.com/docs)
- [Stripe React Elements](https://stripe.com/docs/stripe-js/react)
- [Subscription Lifecycle](https://stripe.com/docs/billing/subscriptions/overview)
- [Webhooks Guide](https://stripe.com/docs/webhooks)
