# Módulo de Auditoria Completa

## Visão Geral

Este módulo implementa um sistema completo de auditoria com trilha imutável de todas as ações, rastreamento de IP/geolocalização, alertas de segurança automáticos, e relatórios de compliance para ISO 27001, SOC 2 e LGPD.

## Funcionalidades Implementadas

### 1. Modelos de Dados

- **AuditLog**: Log imutável de todas as ações de usuários
  - Rastreamento completo: usuário, organização, ação, recurso
  - Metadados: IP, user-agent, geolocalização
  - Before/after para mudanças
  - Severidade e marcação de ações do sistema
  - Índices otimizados para queries performáticas

- **SecurityAlert**: Alertas automáticos para comportamento suspeito
  - Tipos: mass_download, unusual_access, failed_attempts, suspicious_location, privilege_escalation
  - Severidade: low, medium, high
  - Status de resolução e notas

### 2. Captura Automática de Ações

**Toda rota que altera dados é registrada.** A lista fica em `audit-routes.ts`:
cada rota POST/PUT/PATCH/DELETE tem uma entrada (o que aconteceu, sobre qual item,
de qual organização) ou um `skip('motivo')`. O teste `audit-routes.spec.ts` lê
todos os controllers e falha se uma rota nova ficar de fora — para adicionar um
endpoint, adicione a entrada correspondente.

- **AuditInterceptor** (global): depois que a rota responde, grava a entrada com
  quem fez (membro, assinante externo, admin, sistema), item e nome do item, IP,
  local, navegador e os dados enviados (sem segredos: `redact.ts`). O nome do item
  é lido antes da alteração, então exclusões continuam legíveis. Rotas com
  `failure` também registram tentativas recusadas (senha errada, código errado).
- **AllExceptionsFilter**: registra todo 403 de usuário autenticado como
  `access_denied` (os guards de permissão rodam antes do interceptor).
- **Arquivos**: `GET /storage/signed-url/:id` só entrega arquivos que o usuário pode
  ver (`FileAccessService`) e registra `view` ou `download` (`?purpose=download`).
- **Sem usuário logado**: links públicos de assinatura/download identificam o
  assinante pelo token (`AuditLookupService`); a limpeza automática da lixeira
  registra cada item apagado como ação do sistema.
- **Idioma**: o nome de um ator automático é gravado como código estável
  (`system:trashCleanup`, `system:portalSignedShare`, em `audit-text.ts`) e quem lê
  (web, exportação JSON, relatório) traduz; linhas antigas com texto em português
  aparecem como foram gravadas. A descrição de um alerta de segurança é gravada
  como chave `audit.alerts.*` + params (`description_key`/`description_params`)
  mais o texto em português como reserva. O nome de uma versão (`Versão N de
  <documento>`) é gravado como nome do documento + `details.versionNumber`. O
  relatório de conformidade sai no idioma do `Accept-Language`; IDs de controle e
  referências legais não mudam.
- **Fora de organização**: login, falha de login, senha e back office ficam com
  `organization_id` nulo.
- **Listener**: `approval.workflow.created` (fluxos criados à mão ou
  automaticamente no upload). Os listeners de `document.version.created` e
  `approval.step.completed` só esvaziam as filas antigas — essas ações agora vêm
  das rotas HTTP.

O que **não** é registrado (de propósito): leituras de listas e telas (árvore,
contadores, notificações), marcar notificações como lidas, renovação de sessão,
webhook do Stripe e os envios de lembretes agendados. Cada caso está em
`audit-routes.ts` com o motivo.

### 3. Geolocalização

- **GeolocationService**: Integração com MaxMind GeoIP2
  - Placeholder implementation pronta para MaxMind
  - Suporte a GeoLite2 (gratuito) ou GeoIP2 (pago)
  - Não bloqueia requisições principais

### 4. Alertas de Segurança

- **SecurityAlertService**: Detecção de anomalias em tempo real
  - Mass Download: >50 documentos em 5 minutos
  - Failed Attempts: 5+ acessos negados em 10 minutos
  - Suspicious Location: IP novo para um membro que já tem histórico
  - Unusual Access: implementado, mas **não ligado** (usa o horário do servidor, não o do cliente)
  - Privilege Escalation: Mudanças em permissões

- Deduplicação automática (não cria alertas duplicados em 24h)
- Notificações para administradores (TODO: implementar)

### 5. APIs RESTful

#### Audit Logs

- `GET /organizations/:orgId/audit/logs` - Listar logs com filtros avançados
- `GET /organizations/:orgId/audit/logs/:logId` - Detalhes de um log específico
- `POST /organizations/:orgId/audit/logs/export` - Exportar logs (CSV/JSON com hash SHA-256)

#### Security Alerts

- `GET /organizations/:orgId/audit/security-alerts` - Listar alertas
- `PATCH /organizations/:orgId/audit/security-alerts/:alertId/resolve` - Resolver alerta

#### Compliance Reports

- `POST /organizations/:orgId/audit/compliance/reports` - Gerar relatório de compliance
  - Suporte a LGPD, ISO 27001, SOC 2
  - Relatórios pré-formatados com seções específicas

### 6. Permissões

- `audit.view` - Visualizar logs de auditoria
- `audit.export` - Exportar logs
- `audit.security_alerts.view` - Visualizar alertas de segurança
- `audit.security_alerts.resolve` - Resolver alertas

### 7. Exportação e Compliance

- **Exportação com Integridade**:
  - Formato JSON ou CSV
  - Hash SHA-256 para verificação de integridade
  - Filtros aplicáveis (data, ação, tipo de recurso, severidade)

- **Relatórios de Compliance**:
  - **LGPD**: Registro de operações, acessos a dados de titular, incidentes
  - **ISO 27001**: Controle de acesso, registro e monitoramento, gestão de incidentes
  - **SOC 2**: Controles de acesso, monitoramento de sistema, resposta a eventos

## Estrutura de Arquivos

```
apps/api/src/modules/audit/
├── README.md                           # Este arquivo
├── audit.module.ts                     # Módulo principal
├── audit.service.ts                    # Serviço central de auditoria
├── audit.interceptor.ts                # Interceptor global
├── services/
│   ├── geolocation.service.ts          # Geolocalização por IP
│   └── security-alert.service.ts       # Detecção de anomalias
├── listeners/                          # Event listeners RabbitMQ
│   ├── document-created.listener.ts
│   ├── document-version-created.listener.ts
│   ├── approval-step-completed.listener.ts
│   └── approval-workflow-created.listener.ts
├── useCases/
│   ├── list-audit-logs.useCase.ts
│   ├── get-audit-log-details.useCase.ts
│   ├── export-audit-logs.useCase.ts
│   ├── list-security-alerts.useCase.ts
│   ├── resolve-security-alert.useCase.ts
│   └── generate-compliance-report.useCase.ts
└── controllers/
    ├── list-audit-logs.controller.ts
    ├── get-audit-log-details.controller.ts
    ├── export-audit-logs.controller.ts
    ├── list-security-alerts.controller.ts
    ├── resolve-security-alert.controller.ts
    └── generate-compliance-report.controller.ts
```

## Migrations

```
apps/api/db/migrations/
├── 20251030100001-create_audit_enums.js
├── 20251030100002-create_audit_logs.js
├── 20251030100003-create_security_alerts.js
└── 20251030100004-add-audit-permissions.js
```

## Variáveis de Ambiente

```env
# Optional: MaxMind license key for geolocation
MAXMIND_LICENSE_KEY=xxx

# Audit log retention (default: 7 years = 2555 days)
AUDIT_RETENTION_DAYS=2555

# Email for security alerts (TODO: implement notification)
SECURITY_ALERT_EMAIL=security@company.com
```

## Configuração

1. **Instalar dependências** (se usar MaxMind):

   ```bash
   npm install @maxmind/geoip2-node
   ```

2. **Executar migrations**:

   ```bash
   npm run migration:run
   ```

3. **Configurar MaxMind** (opcional):
   - Criar conta em https://www.maxmind.com/
   - Baixar GeoLite2-City database
   - Configurar MAXMIND_LICENSE_KEY no .env
   - Atualizar GeolocationService com implementação real

## Próximas Etapas (Frontend)

### 1. Página de Audit Logs

- Tabela com filtros avançados (data, ação, recurso, usuário, severidade)
- Drill-down para detalhes com diff visual (before/after)
- Exportação com indicador de progresso

### 2. Dashboard de Segurança

- Cards de resumo (alertas ativos, críticos, atividade 24h)
- Lista de alertas recentes
- Gráfico de atividade temporal
- Mapa de acessos por localização

### 3. Página de Compliance

- Templates pré-configurados (LGPD, ISO 27001, SOC 2)
- Seleção de período
- Preview e download em PDF/CSV
- Histórico de relatórios gerados

## Testes

TODO: Implementar testes end-to-end:

- Criação de audit logs via eventos
- Detecção de anomalias
- Exportação de logs com hash
- Geração de relatórios de compliance

## Compliance

Este módulo atende aos seguintes requisitos:

- ✅ **LGPD Art. 37**: Registro de operações com dados pessoais
- ✅ **ISO 27001**:
  - A.9.4 - Controle de acesso
  - A.12.4 - Registro e monitoramento
  - A.16.1 - Gestão de incidentes
  - A.9.2 - Gerenciamento de acesso de usuário
- ✅ **SOC 2**:
  - CC6.1 - Controles de acesso lógico e físico
  - CC7.2 - Monitoramento de sistema
  - CC7.3 - Resposta a eventos de segurança
  - CC6.6 - Logging e monitoramento de auditoria

## Performance

- **Índices otimizados** para queries frequentes
- **Paginação** em todas as listagens
- **Logging assíncrono** não bloqueia requisições principais
- **Deduplicação de alertas** evita spam

## Segurança

- Logs são **imutáveis** (apenas inserção, sem update/delete)
- **Hash SHA-256** em exportações para verificação de integridade
- **Sanitização** de dados sensíveis (passwords, tokens)
- **Isolamento** total entre organizações

## Suporte

Para questões ou melhorias, contate o time de desenvolvimento.
