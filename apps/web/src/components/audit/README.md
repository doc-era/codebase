# Sistema de Auditoria - Frontend

Este diretório contém os componentes React para o sistema de auditoria completa do Doc Era.

## 📁 Estrutura de Componentes

### Componentes Principais

#### `ActivityLog.tsx`

Registro de atividades (aba "Atividades"):

- **Filtros**: período (7/30/90 dias, tudo ou datas escolhidas), pessoa, ação e tipo de item
- **Lista por dia**: cada linha é uma frase ("Ana aprovou uma etapa de aprovação") com hora, local e IP
- **Exportação**: CSV e JSON com os filtros atuais (permissão `audit.export`)
- **Detalhes**: painel lateral (`AuditLogDetailsDialog`)

#### `AuditLogDetailsDialog.tsx`

Painel lateral com tudo o que foi gravado para um registro: quem, ação, item, gravidade, IP, local, navegador e metadados (antes/depois, motivo, detalhes).

#### `SecurityOverview.tsx`

Aba "Segurança":

- **Totais**: alertas pendentes, pendentes de gravidade alta e resolvidos
- **Alertas**: filtro Pendentes/Resolvidos/Todos; "Resolver" exige `audit.security_alerts.resolve`
- **Relatórios de conformidade**: LGPD, ISO 27001 e SOC 2 (JSON) para 30/90/365 dias

#### `ResolveAlertDialog.tsx`

Modal para resolver um alerta com uma nota (mínimo de 10 caracteres).

#### `labels.ts`

Rótulos em português de ações, itens, gravidades e tipos de alerta, e a frase de cada registro (`describeAction`).

## 🛣️ Páginas

### `/dashboard/[orgId]/audit`

Redireciona para `/audit/info`.

### `/dashboard/[orgId]/audit/info`

Exibe `ActivityLog`.

### `/dashboard/[orgId]/audit/security`

Exibe `SecurityOverview`.

## 🎨 Layout

O layout (`/audit/layout.tsx`) fornece:

- Título "Auditoria" e abas Atividades / Segurança (cada aba só aparece com a permissão correspondente)
- Estrutura consistente para todas as páginas de auditoria

## 📊 Tipos TypeScript

Definidos em `/types/audit.ts`:

```typescript
// Principais tipos
type AuditLog = {
  id: string;
  action: AuditAction;
  resourceType: ResourceType;
  memberName: string | null;
  ipAddress: string | null;
  geolocation: { country; city; lat; lon } | null;
  severity: AuditSeverity;
  metadata: { before; after; reason; details };
  createdAt: string;
};

type SecurityAlert = {
  id: string;
  alertType: SecurityAlertType;
  severity: SecurityAlertSeverity;
  description: string;
  resolvedAt: string | null;
  resolutionNotes: string | null;
  createdAt: string;
};
```

## 🔌 Hooks Customizados

### `/hooks/api/useAuditLogs.tsx`

- `useAuditLogs(filters)`: Lista logs com filtros
- `useAuditLogDetails(logId)`: Detalhes de um log específico
- `useExportAuditLogs()`: Exporta logs em CSV/JSON

### `/hooks/api/useSecurityAlerts.tsx`

- `useSecurityAlerts(filters)`: Lista alertas com filtros
- `useResolveSecurityAlert()`: Resolve um alerta

### `/hooks/api/useComplianceReports.tsx`

- `useGenerateComplianceReport()`: Gera relatórios LGPD/ISO/SOC2

## 🎯 Funcionalidades

### Logs de Auditoria

✅ Filtros por ação, recurso, severidade, membro, período  
✅ Paginação com 20 registros por página  
✅ Exportação CSV/JSON com hash para imutabilidade  
✅ Visualização de detalhes com before/after metadata  
✅ Rastreamento de IP e geolocalização  
✅ Timezone preciso e formatação em pt-BR

### Alertas de Segurança

✅ Detecção automática de 5 tipos de anomalias  
✅ Classificação por severidade (baixa, média, alta)  
✅ Sistema de resolução com notas obrigatórias  
✅ Filtros por tipo, severidade e status

### Dashboard de Segurança

✅ 4 cards de métricas-chave  
✅ Distribuição de alertas por tipo  
✅ Geração de relatórios de compliance  
✅ Seleção de período customizável

## 🔐 Permissões

As páginas de auditoria requerem a permissão `audit.view` configurada no sistema de permission sets.

## 📱 Responsividade

Todos os componentes são responsivos usando:

- Container queries (`@container`)
- Breakpoints: `@[600px]`, `@[900px]`, `@[1200px]`
- Layout adaptativo para mobile/tablet/desktop

## 🎨 Design System

Utiliza os componentes do shadcn/ui:

- `Table`, `Card`, `Badge`, `Button`
- `Select`, `Popover`, `Calendar`
- `Dialog`, `Alert`, `Separator`

## 🌐 Integração com Backend

Todas as requisições passam por:

- `NEXT_PUBLIC_API_URL` (variável de ambiente)
- Autenticação via Bearer token (localStorage)
- Context do `OrganizationContext` para org ID

## 📝 Notificações

Usa `sonner` para toasts:

```typescript
import { toast } from "sonner";

toast.success("Título", { description: "Mensagem" });
toast.error("Erro", { description: "Detalhes" });
```

## 🚀 Próximos Passos

- [ ] Adicionar gráficos de atividade ao longo do tempo
- [ ] Implementar busca full-text nos logs
- [ ] Dashboard de compliance com score e checklist
- [ ] Notificações em tempo real de novos alertas
- [ ] Exportação de relatórios em PDF
