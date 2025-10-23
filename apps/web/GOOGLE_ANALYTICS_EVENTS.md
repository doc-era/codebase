# Google Analytics Events - Doc Era

Este documento descreve todos os eventos do Google Analytics implementados no Doc Era para rastreamento de conversões, engajamento e comportamento do usuário.

## Configuração

### Variáveis de Ambiente Necessárias

```env
NEXT_PUBLIC_GOOGLE_ANALYTICS_ID=G-XXXXXXXXXX
NEXT_PUBLIC_GOOGLE_TAG_MANAGER_ID=GTM-XXXXXXX
```

### Componente Base

O `GoogleMarketingTools` component já está configurado no `layout.tsx` e carrega automaticamente o Google Analytics e Google Tag Manager.

## Eventos Implementados

### 1. Eventos de Conversão (GA4 Recommended Events)

#### `sign_up`

- **Descrição**: Registro completo de usuário
- **Parâmetros**: `method` (opcional)
- **Localização**: Register page
- **Trigger**: Após registro bem-sucedido

#### `login`

- **Descrição**: Login bem-sucedido
- **Parâmetros**: `method` (opcional)
- **Localização**: Login page
- **Trigger**: Após login bem-sucedido

#### `begin_checkout`

- **Descrição**: Início do processo de pagamento
- **Parâmetros**: `value`, `currency`
- **Localização**: Pricing/checkout flow
- **Trigger**: Quando usuário inicia processo de pagamento

#### `purchase`

- **Descrição**: Compra/assinatura concluída
- **Parâmetros**: `value`, `currency`, `transaction_id`
- **Localização**: Payment success
- **Trigger**: Após pagamento bem-sucedido

### 2. Eventos de Engajamento

#### `page_view`

- **Descrição**: Visualização de página
- **Parâmetros**: `page_title`, `page_location`
- **Localização**: Todas as páginas
- **Trigger**: Automático via Next.js

#### `scroll_depth`

- **Descrição**: Profundidade de scroll
- **Parâmetros**: `depth_percentage` (25, 50, 75, 100)
- **Localização**: Landing page
- **Trigger**: Quando usuário atinge marcos de scroll

#### `search`

- **Descrição**: Busca realizada
- **Parâmetros**: `search_term`
- **Localização**: Dashboard
- **Trigger**: Quando usuário realiza busca

#### `click`

- **Descrição**: Clique em link externo
- **Parâmetros**: `link_url`, `link_text`
- **Localização**: Todas as páginas
- **Trigger**: Clique em links externos

### 3. Eventos de Negócio Customizados

#### `cta_click`

- **Descrição**: Clique em call-to-action
- **Parâmetros**: `cta_name`, `cta_location`
- **Localização**: Landing page, pricing section
- **Trigger**: Clique em botões CTA

**Exemplos de CTAs rastreados**:

- "Começar Trial Grátis" (hero_section)
- "Ver Demonstração" (hero_section)
- "Começar Trial" (pricing_trial_card)
- "Começar Agora" (pricing_paid_card, final_cta)

#### `demo_click`

- **Descrição**: Clique no botão de demonstração
- **Parâmetros**: Nenhum
- **Localização**: Landing page hero
- **Trigger**: Clique em "Ver Demonstração"

#### `trial_start`

- **Descrição**: Início do trial
- **Parâmetros**: Nenhum
- **Localização**: Landing page
- **Trigger**: Clique em "Começar Trial Grátis"

#### `feature_tab_click`

- **Descrição**: Clique em tab de feature
- **Parâmetros**: `feature_name`
- **Localização**: Landing page features section
- **Trigger**: Clique em tabs de features

#### `feature_view`

- **Descrição**: Visualização de feature
- **Parâmetros**: `feature_name`
- **Localização**: Landing page features section
- **Trigger**: Quando feature entra no viewport

#### `pricing_view`

- **Descrição**: Visualização da seção de preços
- **Parâmetros**: Nenhum
- **Localização**: Landing page pricing section
- **Trigger**: Quando seção de preços entra no viewport

#### `footer_link_click`

- **Descrição**: Clique em link do footer
- **Parâmetros**: `link_name`
- **Localização**: Footer da landing page
- **Trigger**: Clique em links do footer

### 4. Eventos de Autenticação

#### `login_start`

- **Descrição**: Usuário começa a preencher formulário de login
- **Parâmetros**: Nenhum
- **Localização**: Login page
- **Trigger**: Primeira interação com o form

#### `login_submit`

- **Descrição**: Submissão do formulário de login
- **Parâmetros**: Nenhum
- **Localização**: Login page
- **Trigger**: Submissão do form

#### `login_success`

- **Descrição**: Login bem-sucedido
- **Parâmetros**: Nenhum
- **Localização**: Login page
- **Trigger**: Após login bem-sucedido

#### `login_error`

- **Descrição**: Erro no login
- **Parâmetros**: `error_code`
- **Localização**: Login page
- **Trigger**: Quando login falha

#### `forgot_password_click`

- **Descrição**: Clique em "Esqueci minha senha"
- **Parâmetros**: Nenhum
- **Localização**: Login page
- **Trigger**: Clique no link "Esqueceu sua senha?"

#### `register_start`

- **Descrição**: Usuário começa a preencher formulário de registro
- **Parâmetros**: Nenhum
- **Localização**: Register page
- **Trigger**: Primeira interação com o form

#### `register_submit`

- **Descrição**: Submissão do formulário de registro
- **Parâmetros**: Nenhum
- **Localização**: Register page
- **Trigger**: Submissão do form

#### `register_success`

- **Descrição**: Registro bem-sucedido
- **Parâmetros**: Nenhum
- **Localização**: Register page
- **Trigger**: Após registro bem-sucedido

#### `register_error`

- **Descrição**: Erro no registro
- **Parâmetros**: `error_code`
- **Localização**: Register page
- **Trigger**: Quando registro falha

### 5. Eventos de Produto (Dashboard)

#### `document_upload`

- **Descrição**: Upload de documento
- **Parâmetros**: `file_type`, `file_size`
- **Localização**: Dashboard
- **Trigger**: Após upload bem-sucedido

#### `document_view`

- **Descrição**: Visualização de documento
- **Parâmetros**: `document_id`
- **Localização**: Dashboard
- **Trigger**: Abertura de documento

#### `document_download`

- **Descrição**: Download de documento
- **Parâmetros**: `document_id`
- **Localização**: Dashboard
- **Trigger**: Download de documento

#### `document_share`

- **Descrição**: Compartilhamento de documento
- **Parâmetros**: `document_id`
- **Localização**: Dashboard
- **Trigger**: Compartilhamento de documento

#### `document_delete`

- **Descrição**: Exclusão de documento
- **Parâmetros**: `document_id`
- **Localização**: Dashboard
- **Trigger**: Exclusão de documento

### 6. Eventos de Organização

#### `organization_create`

- **Descrição**: Criação de organização
- **Parâmetros**: Nenhum
- **Localização**: Dashboard
- **Trigger**: Criação de nova organização

#### `organization_switch`

- **Descrição**: Troca de organização
- **Parâmetros**: `organization_id`
- **Localização**: Dashboard
- **Trigger**: Troca entre organizações

#### `user_invite`

- **Descrição**: Convite de usuário
- **Parâmetros**: Nenhum
- **Localização**: Dashboard
- **Trigger**: Envio de convite

### 7. Eventos de Erro

#### `error`

- **Descrição**: Erro geral da aplicação
- **Parâmetros**: `error_message`, `error_location`
- **Localização**: Toda a aplicação
- **Trigger**: Quando erro ocorre

#### `api_error`

- **Descrição**: Erro de API
- **Parâmetros**: `error_code`, `error_message`
- **Localização**: Toda a aplicação
- **Trigger**: Erro em chamadas de API

#### `validation_error`

- **Descrição**: Erro de validação
- **Parâmetros**: `field_name`, `error_message`
- **Localização**: Formulários
- **Trigger**: Erro de validação em forms

## Como Usar

### Hook Principal

```typescript
import { useGoogleAnalytics } from "@/hooks/use-google-analytics";

const { trackCTAClick, trackLoginSuccess } = useGoogleAnalytics();

// Rastrear clique em CTA
trackCTAClick("Começar Trial", "hero_section");

// Rastrear login bem-sucedido
trackLoginSuccess();
```

### Funções Auxiliares

```typescript
import { trackScrollDepth, trackPageEngagement } from "@/lib/google-analytics";

// Rastrear profundidade de scroll
trackScrollDepth(75);

// Rastrear tempo de engajamento
trackPageEngagement(30000);
```

## Testando Eventos

### 1. Google Analytics DebugView

- Acesse o Google Analytics
- Vá para DebugView
- Visualize eventos em tempo real

### 2. Chrome DevTools

- Abra o Network tab
- Filtre por "google-analytics"
- Verifique requisições de eventos

### 3. Google Tag Assistant

- Instale a extensão do Chrome
- Navegue pelo site
- Verifique tags carregadas

### 4. Console do Navegador

```javascript
// Verificar se gtag está disponível
console.log(typeof window.gtag);

// Verificar eventos enviados
window.gtag("event", "test_event", { test_param: "test_value" });
```

## Monitoramento e Otimização

### Métricas Importantes

1. **Taxa de Conversão**: `sign_up` / `page_view`
2. **Engajamento**: `scroll_depth`, `feature_view`
3. **Funil de Conversão**: `cta_click` → `trial_start` → `sign_up`
4. **Retenção**: `login` / `sign_up`

### Relatórios Recomendados

1. **Conversões**: Eventos de `sign_up`, `login`, `purchase`
2. **Engajamento**: `feature_view`, `scroll_depth`, `pricing_view`
3. **Funil**: Sequência de eventos de conversão
4. **Erros**: `error`, `api_error`, `validation_error`

## Próximos Passos

1. **Configurar Goals no GA4** para eventos de conversão
2. **Criar Audiences** baseadas em comportamento
3. **Implementar Enhanced Ecommerce** para Stripe
4. **Adicionar User Properties** para segmentação
5. **Configurar Remarketing** com Google Ads

## Troubleshooting

### Eventos não aparecem no GA4

- Verificar se as variáveis de ambiente estão configuradas
- Confirmar se o Google Analytics está carregado
- Verificar se os eventos estão sendo enviados no Network tab

### Eventos duplicados

- Verificar se não há múltiplas instâncias do hook
- Confirmar se os eventos não estão sendo disparados múltiplas vezes

### Performance

- Os eventos são enviados de forma assíncrona
- Não impactam a performance da aplicação
- São enviados apenas no cliente (não no SSR)
