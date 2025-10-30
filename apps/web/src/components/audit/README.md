# Sistema de Auditoria - Frontend

Este diretório contém os componentes React para o sistema de auditoria completa do Doc Era.

## 📁 Estrutura de Componentes

### Componentes Principais

#### `AuditLogsTable.tsx`

Tabela principal de logs de auditoria com:

- **Filtros avançados**: Ação, tipo de recurso, severidade, período (data inicial/final)
- **Paginação**: Navegação entre páginas de resultados
- **Exportação**: CSV e JSON com hash SHA-256
- **Detalhes**: Modal com informações completas de cada log

#### `AuditLogDetailsDialog.tsx`

Modal de detalhes do log de auditoria exibindo:

- Informações básicas (data, usuário, ação, recurso)
- Dados de rede (IP, geolocalização, user-agent)
- Metadados (before/after, motivo, detalhes)

#### `SecurityAlertsTable.tsx`

Tabela de alertas de segurança com:

- **Filtros**: Tipo de alerta, severidade, status (pendente/resolvido)
- **Resolução**: Modal para marcar alertas como resolvidos com notas
- **Badges visuais**: Cores diferentes por severidade

#### `SecurityDashboard.tsx`

Dashboard principal de segurança contendo:

- **Métricas-chave**: Total de alertas, pendentes, alta severidade, atividades
- **Distribuição de alertas**: Breakdown por tipo de alerta
- **Relatórios de compliance**: Geração de LGPD, ISO 27001, SOC 2

#### `ResolveAlertDialog.tsx`

Modal para resolução de alertas de segurança com campo para notas de resolução.

## 🛣️ Páginas

### `/dashboard/[orgId]/audit`

Página principal que redireciona para `/audit/logs`

### `/dashboard/[orgId]/audit/logs`

- Exibe o componente `AuditLogsTable`
- Listagem completa de todos os logs de auditoria
- Filtros, paginação e exportação

### `/dashboard/[orgId]/audit/security`

- Exibe o `SecurityDashboard` com métricas
- Exibe o `SecurityAlertsTable` com alertas detectados
- Geração de relatórios de compliance

## 🎨 Layout

O layout (`/audit/layout.tsx`) fornece:

- Navegação por tabs (Logs / Segurança)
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
