# Roadmap de Funcionalidades - Doc Era

## Introdução

Este documento apresenta o roadmap de desenvolvimento do sistema Doc Era, organizando as funcionalidades futuras por prioridade e detalhando aspectos técnicos e de negócio. O objetivo é servir como guia estratégico para decisões de produto e referência para implementação técnica.

### Como Usar Este Roadmap

- **Priorização**: As funcionalidades estão organizadas em quatro categorias - Alta, Média, Baixa Prioridade e Quick Wins
- **Status**: Acompanhe o progresso de cada funcionalidade através dos indicadores visuais
- **Estimativas**: Use as estimativas de esforço para planejamento de sprints
- **Dependências**: Verifique pré-requisitos antes de iniciar implementação

### Legenda de Status

- 🟡 **Planejado**: Funcionalidade documentada, aguardando início
- 🔵 **Em Desenvolvimento**: Implementação em andamento
- 🟢 **Concluído**: Funcionalidade implementada e em produção
- 🔴 **Bloqueado**: Aguardando dependências ou decisões

### Estimativas de Esforço

- **S (Small)**: 1-3 dias de desenvolvimento
- **M (Medium)**: 1 semana de desenvolvimento
- **L (Large)**: 2-3 semanas de desenvolvimento
- **XL (Extra Large)**: 1+ mês de desenvolvimento

---

## 🔥 Alta Prioridade

Funcionalidades que complementam diretamente os recursos existentes e resolvem dores reais dos usuários.

### 1. Lembretes e Datas Importantes (Expansão)

**Prioridade**: Alta  
**Status**: 🟡 Planejado  
**Estimativa**: M  
**Dependências**: Sistema de Notificações, Extração de Datas (já implementado)

#### Descrição

Expansão do sistema de extração automática de datas para incluir lembretes recorrentes e integrações com calendários externos. Permite que usuários configurem múltiplos lembretes para cada data importante e recebam notificações via email e in-app.

#### Valor de Negócio

Garante que prazos críticos nunca sejam perdidos. O sistema já identifica datas, mas falta o acompanhamento contínuo. Esta funcionalidade transforma dados extraídos em ações concretas, prevenindo multas, perda de prazos e problemas legais.

#### Escopo Técnico

**Backend**:

- Novo modelo `DocumentDateReminder` com campos:
  - `documentDateId`, `reminderType` (before_deadline, on_deadline, recurring)
  - `reminderOffset` (dias antes), `isRecurring`, `recurrencePattern`
  - `lastSent`, `nextSend`, `isActive`
- Endpoints:
  - `POST /organizations/:orgId/documents/:docId/dates/:dateId/reminders`
  - `GET /organizations/:orgId/documents/:docId/dates/:dateId/reminders`
  - `PUT /organizations/:orgId/reminders/:id`
  - `DELETE /organizations/:orgId/reminders/:id`
- Scheduled task para envio de lembretes (`SEND_DATE_REMINDERS`)
- Integração com Google Calendar/Outlook API (opcional)

**Frontend**:

- Componente `ReminderConfiguration` para configurar lembretes
- Modal de criação de lembretes com presets (1 dia, 1 semana, 1 mês antes)
- Dashboard de "Próximos Vencimentos" na página inicial
- Badge de notificações de prazos próximos
- Hooks: `useCreateReminder`, `useListReminders`, `useUpcomingDeadlines`

#### Casos de Uso Principais

1. **Escritório Contábil**: Configura lembrete 7 dias antes de vencimento de impostos, recebe email automático
2. **Departamento Jurídico**: Define lembretes recorrentes para renovações anuais de contratos
3. **RH**: Alerta 30 dias antes do vencimento de documentos trabalhistas

#### Riscos e Considerações

- Volume de emails pode ser alto, considerar preferências de notificação por usuário
- Sincronização com calendários externos pode ter limitações de API
- Lembretes recorrentes precisam lidar com datas móveis (feriados, fins de semana)

---

### 2. Compartilhamento Externo Seguro

**Prioridade**: Alta  
**Status**: 🟡 Planejado  
**Estimativa**: L  
**Dependências**: Sistema de Armazenamento

#### Descrição

Permite compartilhar documentos com usuários externos (clientes, fornecedores, parceiros) sem necessidade de criar contas no sistema. Gera links temporários com controles de segurança como senha, expiração, limite de downloads e rastreamento de acesso.

#### Valor de Negócio

Elimina necessidade de enviar documentos por email ou ferramentas não seguras (WhatsApp, Dropbox público). Mantém controle total sobre quem acessa o quê, com auditoria completa. Essencial para casos de uso como consultoria, advocacia e vendas.

#### Escopo Técnico

**Backend**:

- Novo modelo `ExternalShare` com campos:
  - `documentId`, `createdByMemberId`, `shareToken` (UUID único)
  - `expiresAt`, `maxDownloads`, `downloadCount`
  - `requirePassword`, `passwordHash`
  - `allowDownload`, `allowPrint`, `showWatermark`
  - `recipientEmail`, `recipientName`
- Modelo `ExternalShareAccess` para tracking:
  - `externalShareId`, `accessedAt`, `ipAddress`, `userAgent`
  - `action` (view, download, print)
- Endpoints:
  - `POST /organizations/:orgId/documents/:docId/shares`
  - `GET /organizations/:orgId/documents/:docId/shares`
  - `DELETE /organizations/:orgId/shares/:id`
  - `GET /public/share/:token` (sem autenticação)
  - `POST /public/share/:token/access` (validação de senha)
- Scheduled task para limpar shares expirados

**Frontend**:

- Modal de criação de compartilhamento com configurações
- Interface pública de visualização de documento compartilhado
- Lista de compartilhamentos ativos com analytics (quantos acessos)
- Componente de validação de senha para acesso
- Hooks: `useCreateShare`, `useListShares`, `useRevokeShare`, `usePublicDocument`

#### Casos de Uso Principais

1. **Escritório de Advocacia**: Compartilha petição com cliente para revisão, link expira em 48h
2. **Consultoria**: Envia proposta comercial para prospect, rastreia se foi visualizada
3. **RH**: Compartilha contrato de trabalho com novo funcionário antes do primeiro dia

#### Riscos e Considerações

- Segurança: garantir que tokens sejam imprevisíveis e não enumeráveis
- Performance: visualização pública não deve sobrecarregar servidor
- Watermarks podem ser removidos por screenshot, considerar apenas como dissuasão
- Links compartilhados podem vazar, ter revogação rápida

---

### 3. Sistema de Comentários e Anotações

**Prioridade**: Alta  
**Status**: 🟢 Parcialmente Implementado  
**Estimativa**: L  
**Dependências**: Sistema de Notificações (para integração futura)  
**Última Atualização**: 27/10/2025

#### Descrição

Sistema completo de comentários em documentos e versões, com suporte a threads, menções (@), anotações inline em PDFs, e notificações automáticas. Centraliza toda comunicação sobre documentos dentro da plataforma.

#### Valor de Negócio

Elimina comunicação fragmentada por email, WhatsApp ou Slack sobre documentos. Todo contexto fica registrado junto ao documento, facilitando auditoria e onboarding de novos membros. Aumenta colaboração e reduz mal-entendidos.

#### Status da Implementação

**✅ Implementado**:

**Backend**:

- ✅ Modelo `DocumentComment` completo com todos os campos
- ✅ Suporte a comentários em documentos e versões específicas
- ✅ Sistema de threads/respostas (parentCommentId)
- ✅ Sistema de menções (@mentions) com array de memberIds
- ✅ Funcionalidade de resolver/marcar como resolvido
- ✅ Soft delete para comentários com respostas
- ✅ Todos os endpoints CRUD:
  - `POST /organizations/:orgId/documents/:docId/comments`
  - `GET /organizations/:orgId/documents/:docId/comments` (com paginação e filtros)
  - `GET /organizations/:orgId/comments/:id/replies`
  - `PUT /organizations/:orgId/comments/:id`
  - `DELETE /organizations/:orgId/comments/:id`
  - `POST /organizations/:orgId/comments/:id/resolve`
- ✅ Publicação de eventos via RabbitMQ (commentCreated)
- ✅ Integração com sistema de permissões
- ✅ Testes unitários completos (create, update, delete, resolve, list, replies)

**Frontend**:

- ✅ Sidebar de comentários integrado ao documento
- ✅ Editor rico com suporte a Markdown (bold, italic, lists, links)
- ✅ Sistema de menções com autocomplete (@)
- ✅ Visualização e renderização correta de menções
- ✅ Threads de respostas colapsáveis
- ✅ Filtros por versão do documento
- ✅ Filtros por status (todos, abertos, resolvidos)
- ✅ Contador de comentários
- ✅ Botão de resolver/reabrir comentários
- ✅ Edição inline de comentários (apenas autor)
- ✅ Deleção de comentários (soft delete se tiver respostas)
- ✅ Hooks completos:
  - `useListCommentsQuery`
  - `useCreateCommentMutation`
  - `useUpdateCommentMutation`
  - `useDeleteCommentMutation`
  - `useResolveCommentMutation`
  - `useCommentRepliesQuery`

**🟡 Pendente**:

- ⏳ Modelo `DocumentAnnotation` para anotações inline em PDF
- ⏳ Visualização de anotações inline no PDF viewer
- ⏳ Integração completa com Sistema de Notificações (envio de emails/push)
- ⏳ Indicador de comentários não lidos
- ⏳ Histórico de edições para auditoria

#### Escopo Técnico

**Backend**:

- ✅ Modelo `DocumentComment` com campos:
  - `documentId`, `documentVersionId` (opcional, para comentar versão específica)
  - `authorMemberId`, `content`, `parentCommentId` (para threads)
  - `isResolved`, `resolvedByMemberId`, `resolvedAt`
  - `mentions` (array de memberIds mencionados)
- ⏳ Modelo `DocumentAnnotation` para anotações inline:
  - `documentCommentId`, `pageNumber`, `positionX`, `positionY`
  - `annotationType` (highlight, comment, stamp)
  - `coordinates` (JSON com área selecionada)
- ✅ Endpoints:
  - `POST /organizations/:orgId/documents/:docId/comments`
  - `GET /organizations/:orgId/documents/:docId/comments`
  - `PUT /organizations/:orgId/comments/:id`
  - `DELETE /organizations/:orgId/comments/:id`
  - `POST /organizations/:orgId/comments/:id/resolve`
- ✅ Publicação de eventos (RabbitMQ) para notificações
- ⏳ Integração completa com Sistema de Notificações

**Frontend**:

- ✅ Sidebar de comentários no documento
- ✅ Editor rico para comentários (markdown support)
- ✅ Componente de menção com autocomplete
- ⏳ Visualização de anotações inline no PDF viewer
- ✅ Thread de respostas colapsável
- ⏳ Indicador de comentários não lidos
- ✅ Hooks: `useDocumentComments`, `useCreateComment`, `useResolveComment`

#### Casos de Uso Principais

1. **Revisão de Contrato**: Jurídico menciona financeiro para revisar cláusula de pagamento ✅
2. **Aprovação de Proposta**: Gerente comenta em PDF "Aprovar após ajustar preço na página 3" (⏳ comentário geral implementado, anotação inline pendente)
3. **Feedback de Cliente**: Cliente externo comenta em documento compartilhado (⏳ pendente - apenas membros da organização por enquanto)

#### Riscos e Considerações

- ✅ Volume alto de comentários: Paginação implementada (limite configurável)
- ⏳ Anotações inline em PDF requerem biblioteca específica (PDF.js, react-pdf)
- ⏳ Notificações de menções: Aguardando integração com Sistema de Notificações
- ⏳ Edição de comentários: Histórico de auditoria pendente

#### Próximos Passos

1. Implementar anotações inline em PDF (DocumentAnnotation model + visualização)
2. Integrar com Sistema de Notificações (envio de emails quando mencionado)
3. Adicionar indicador de comentários não lidos
4. Implementar histórico de edições para auditoria
5. Permitir comentários de usuários externos (guests) em documentos compartilhados

---

### 4. Workflows de Aprovação

**Prioridade**: Alta  
**Status**: 🟢 Concluído  
**Estimativa**: XL  
**Dependências**: Sistema de Permissões, Sistema de Notificações  
**Data de Conclusão**: Outubro 2025

#### Descrição

Sistema configurável de fluxos de aprovação para documentos. Permite criar workflows sequenciais com múltiplos níveis de aprovação (Revisor, Aprovador, Responsável), triggers automáticos baseados em regras, delegação, e histórico completo. Documentos seguem etapas definidas até aprovação final ou rejeição.

#### Valor de Negócio

Automatiza processos burocráticos que atualmente são manuais (emails, impressões, assinaturas). Reduz gargalos, aumenta transparência e rastreabilidade. Essencial para compliance e auditoria. ROI alto em redução de tempo administrativo.

#### Implementação Realizada

**Backend**:

- ✅ Modelo `ApprovalPolicy` (equivalente a WorkflowTemplate):
  - Nome, descrição, status ativo/inativo
  - Triggers automáticos configuráveis (pastas, tipos de documento)
  - Três níveis de aprovação: Revisor, Aprovador, Responsável
  - Cada nível com múltiplos membros possíveis
- ✅ Modelo `ApprovalPolicyRole` para papéis de aprovação
- ✅ Modelo `ApprovalInstance` (equivalente a WorkflowInstance):
  - Vinculação com documento e política
  - Status completo (pending, in_progress, approved, rejected, cancelled)
  - Rastreamento de etapas e responsáveis
- ✅ Modelo `ApprovalAction` para histórico de ações:
  - Ações de aprovação, rejeição e delegação
  - Comentários e justificativas
  - Timestamps e rastreamento de autoria
- ✅ Sistema de eventos via RabbitMQ:
  - `document.created` → inicia aprovação automática
  - `approval.action.completed` → notificações
- ✅ Use Cases completos:
  - Criar, editar, deletar políticas
  - Atribuir membros a papéis
  - Iniciar aprovação (manual e automática)
  - Aprovar, rejeitar, delegar
  - Listar aprovações pendentes
- ✅ Endpoints REST completos:
  - CRUD de políticas
  - Gestão de papéis e membros
  - Ações de aprovação
  - Listagem de pendências
- ✅ Testes unitários completos para todos os use cases
- ✅ Permissões granulares (`approval-policies.*`, `approvals.*`)

**Frontend**:

- ✅ Página de gestão de políticas (`/settings/workflows`)
- ✅ Formulários de criação e edição de políticas
- ✅ Configuração de triggers (pastas, tipos de documento)
- ✅ Atribuição de membros a cada papel
- ✅ Dashboard de aprovações pendentes
- ✅ Interface de aprovação no painel do documento
- ✅ Timeline de status da aprovação
- ✅ Botões de ação (Aprovar, Rejeitar, Delegar)
- ✅ Notificações in-app para aprovações pendentes
- ✅ Hooks React Query completos:
  - `useListApprovalPoliciesQuery`
  - `useCreateApprovalPolicyMutation`
  - `useUpdateApprovalPolicyMutation`
  - `useListPendingApprovalsQuery`
  - `useApproveActionMutation`
  - `useRejectActionMutation`
  - `useDelegateActionMutation`

#### Casos de Uso Principais

1. **Aprovação de Contrato**: Jurídico revisa → CFO aprova → CEO assina (sequencial) ✅
2. **Proposta Comercial**: Comercial cria → Financeiro aprova → Diretoria aprova ✅
3. **Documento RH**: RH envia → Gestor aprova → Arquivado automaticamente ✅

#### Melhorias Futuras

- Aprovações paralelas (múltiplos aprovadores simultâneos)
- SLA e escalação automática
- Builder visual drag-and-drop para criação de workflows
- Integração com assinatura eletrônica
- Notificações por email (atualmente apenas in-app)
- Analytics de tempo médio de aprovação

---

### 5. Assinatura Eletrônica de Documentos

**Prioridade**: Alta  
**Status**: 🟡 Planejado  
**Estimativa**: XL  
**Dependências**: Workflows de Aprovação (opcional), Sistema de Notificações

#### Descrição

Permite assinar documentos digitalmente dentro da plataforma, com validade jurídica. Suporta múltiplos signatários, ordem configurável, e integração com provedores de assinatura eletrônica (DocuSign, ClickSign) ou implementação própria com certificados ICP-Brasil.

#### Valor de Negócio

Elimina impressão, assinatura física e digitalização de documentos. Reduz ciclo de aprovação de dias para horas. Essencial para contratos, procurações e documentos legais. Diferencial competitivo forte, especialmente para escritórios de advocacia e consultoria.

#### Escopo Técnico

**Backend**:

- Decisão arquitetural: Integração externa vs implementação própria
  - **Opção A**: Integração com DocuSign/ClickSign (mais rápido, custo por assinatura)
  - **Opção B**: Implementação própria com ICP-Brasil (mais complexo, sem custo recorrente)
- Modelo `DocumentSignature` com campos:
  - `documentId`, `signatureRequestId` (ID externo se usar API)
  - `signers` (JSON array com ordem, nome, email, status)
  - `status` (pending, partially_signed, completed, declined, expired)
  - `initiatedByMemberId`, `expiresAt`, `completedAt`
  - `provider` (docusign, clicksign, internal)
- Modelo `SignatureEvent` para auditoria:
  - `documentSignatureId`, `signerEmail`, `eventType` (sent, opened, signed, declined)
  - `timestamp`, `ipAddress`, `certificateData` (se ICP)
- Endpoints:
  - `POST /organizations/:orgId/documents/:docId/signatures/request`
  - `GET /organizations/:orgId/documents/:docId/signatures`
  - `POST /organizations/:orgId/signatures/:id/sign` (se implementação interna)
  - `POST /webhooks/signature-provider` (callback de providers externos)
- Integração com API do provedor escolhido
- Armazenamento seguro de certificados digitais (se ICP)

**Frontend**:

- Modal de solicitar assinatura com ordem de signatários
- Interface de assinatura (se implementação interna): desenho de assinatura + upload de certificado
- Status de assinatura no painel do documento
- Notificações de pendências de assinatura
- Timeline de eventos de assinatura
- Hooks: `useRequestSignature`, `useSignDocument`, `useSignatureStatus`

#### Casos de Uso Principais

1. **Contrato de Trabalho**: RH envia para novo funcionário assinar antes do primeiro dia
2. **Contrato Comercial**: Empresa envia para cliente, cliente assina, contador assina (3 partes)
3. **Procuração**: Advogado prepara, cliente assina digitalmente com certificado A3

#### Riscos e Considerações

- **Complexidade Legal**: Validade jurídica depende do tipo de assinatura (simples, avançada, qualificada)
- **Custo**: Provedores externos cobram por assinatura (avaliar volume esperado)
- **Segurança**: Certificados ICP precisam de HSM para armazenamento seguro
- **UX**: Processo de assinatura precisa ser extremamente simples para não frustrar usuários
- **Integrações**: Cada provider tem API diferente, considerar abstração
- **Compliance**: Verificar requisitos de LGPD para dados de assinatura

**Recomendação**: Começar com integração DocuSign/ClickSign (opção A) para MVP, avaliar implementação própria se volume justificar.

---

### 6. Lixeira com Recuperação

**Prioridade**: Alta  
**Status**: 🟢 Concluído  
**Estimativa**: S  
**Dependências**: Nenhuma

#### Descrição

Documentos e pastas excluídos vão para lixeira ao invés de serem deletados permanentemente. Usuários podem recuperar itens dentro de um período configurável (padrão 30 dias). Limpeza automática após período de retenção.

#### Valor de Negócio

Previne perdas acidentais de documentos importantes. Funcionalidade esperada por usuários (padrão em todos os sistemas modernos). Implementação rápida com alto valor percebido. Reduz tickets de suporte de "deletei por engano".

#### Escopo Técnico

**Backend**:

- Adicionar campos ao modelo `Document`:
  - `deletedAt` (soft delete timestamp)
  - `deletedByMemberId`
- Adicionar campos ao modelo `Folder`:
  - `deletedAt`
  - `deletedByMemberId`
- Modificar queries existentes para filtrar `deletedAt IS NULL`
- Endpoints:
  - `GET /organizations/:orgId/trash` (listar itens na lixeira)
  - `POST /organizations/:orgId/trash/:itemId/restore` (restaurar)
  - `DELETE /organizations/:orgId/trash/:itemId` (deletar permanentemente)
  - `DELETE /organizations/:orgId/trash/empty` (esvaziar lixeira)
- Scheduled task `CLEANUP_TRASH` para deletar itens > 30 dias

**Frontend**:

- Nova página `/dashboard/:orgId/trash` para visualizar lixeira
- Botões de restaurar/deletar permanentemente
- Indicador de dias restantes antes da exclusão permanente
- Confirmação dupla para "Esvaziar Lixeira"
- Hook: `useTrash`, `useRestoreItem`, `usePermanentDelete`

#### Casos de Uso Principais

1. **Limpeza Acidental**: Usuário deleta pasta errada, restaura em segundos
2. **Recuperação de Auditoria**: Empresa precisa recuperar documento deletado para processo legal
3. **Teste Seguro**: Usuário pode testar exclusão sabendo que pode recuperar

#### Riscos e Considerações

- Storage: itens na lixeira ocupam espaço, considerar no cálculo de cobrança
- Permissões: quem pode restaurar? Apenas quem deletou ou admin também?
- Cascata: ao deletar pasta, todos os documentos dentro vão para lixeira
- Performance: listar lixeira pode ser lento se houver muitos itens

---

## 📊 Média Prioridade

Funcionalidades que agregam valor significativo mas não são críticas imediatas.

### 7. Dashboard de Analytics e Métricas

**Prioridade**: Média  
**Status**: 🟡 Planejado  
**Estimativa**: L  
**Dependências**: Sistema de Auditoria (logs)

#### Descrição

Dashboard com métricas e KPIs sobre uso do sistema: documentos mais acessados, usuários mais ativos, volume de storage por departamento, tempo médio de aprovação, taxa de OCR, etc. Permite decisões baseadas em dados.

#### Valor de Negócio

Visibilidade sobre como a organização usa o sistema. Identifica gargalos, documentos órfãos, usuários inativos. Justifica ROI da ferramenta. Importante para gestores e admins tomarem decisões estratégicas.

#### Escopo Técnico

**Backend**:

- Modelo `AnalyticsEvent` para tracking:
  - `organizationId`, `memberId`, `eventType`, `resourceType`, `resourceId`
  - `timestamp`, `metadata` (JSON)
- Aggregations e views materializadas:
  - `most_accessed_documents`
  - `storage_by_department`
  - `user_activity_summary`
  - `workflow_completion_time_avg`
- Endpoints:
  - `GET /organizations/:orgId/analytics/overview`
  - `GET /organizations/:orgId/analytics/documents`
  - `GET /organizations/:orgId/analytics/users`
  - `GET /organizations/:orgId/analytics/storage`
- Scheduled task para calcular métricas diárias

**Frontend**:

- Nova página `/dashboard/:orgId/analytics`
- Componentes de visualização: gráficos de linha, pizza, barras (recharts)
- Filtros por período, departamento, usuário
- Exportação de relatórios em CSV/PDF
- Cards com KPIs principais
- Hooks: `useAnalyticsOverview`, `useDocumentStats`, `useUserActivity`

#### Casos de Uso Principais

1. **Gestor de TI**: Identifica que 80% do storage está em um departamento, negocia upgrade
2. **Admin**: Descobre documentos não acessados há 2 anos, sugere arquivamento
3. **CFO**: Vê que tempo de aprovação de contratos caiu 50% após implementar workflows

#### Riscos e Considerações

- Performance: agregações pesadas podem impactar banco, usar cache ou views materializadas
- Privacy: alguns usuários podem não querer ser "rastreados"
- Complexidade: cada métrica é uma query diferente, manutenção alta

---

### 8. Busca Inteligente Expandida

**Prioridade**: Média  
**Status**: 🟡 Planejado  
**Estimativa**: L  
**Dependências**: Sistema de OCR (já implementado)

#### Descrição

Expande o sistema de OCR para extrair dados estruturados além de texto puro: CNPJs, CPFs, valores monetários, emails, telefones. Classifica automaticamente tipo de documento (contrato, nota fiscal, RG, etc.). Busca semântica com IA.

#### Valor de Negócio

Transforma documentos em dados acionáveis. Escritórios contábeis podem buscar "notas fiscais > R$ 10.000 do fornecedor X". RH encontra "CPFs de funcionários admitidos em 2024". Reduz trabalho manual de catalogação.

#### Escopo Técnico

**Backend**:

- Modelo `ExtractedData` com campos:
  - `documentId`, `dataType` (cnpj, cpf, currency, email, phone, etc.)
  - `value`, `confidence`, `context`, `pageNumber`
- Use case `ExtractStructuredDataUseCase`:
  - Regex patterns para CPF, CNPJ, emails, telefones
  - Parser de valores monetários (R$ 1.000,00)
  - Machine learning model para classificação de tipo de documento (opcional)
- Use case `ClassifyDocumentTypeUseCase`:
  - Identifica padrões de nota fiscal, contrato, RG, etc.
- Busca semântica com embeddings (OpenAI/Anthropic API)
- Endpoints:
  - `GET /organizations/:orgId/documents/search/structured`
  - `GET /organizations/:orgId/documents/:docId/extracted-data`

**Frontend**:

- Filtros avançados na busca: "CNPJs encontrados", "Valores acima de X"
- Visualização de dados extraídos no painel do documento
- Busca em linguagem natural: "documentos com valor acima de 10 mil reais"
- Tags automáticas baseadas em tipo detectado

#### Casos de Uso Principais

1. **Contabilidade**: Busca todas as notas fiscais de um fornecedor específico por CNPJ
2. **RH**: Encontra documentos com CPF de um funcionário demitido para arquivamento
3. **Jurídico**: Busca contratos que mencionam "rescisão" ou "multa contratual"

#### Riscos e Considerações

- Precisão de regex pode variar, validar extrações
- Machine learning requer treinamento e dados, considerar APIs prontas
- Busca semântica tem custo de API (OpenAI/Anthropic)
- Performance: indexação de embeddings pode ser cara

---

### 9. Templates de Documentos

**Prioridade**: Média  
**Status**: 🟡 Planejado  
**Estimativa**: M  
**Dependências**: Nenhuma

#### Descrição

Biblioteca de templates de documentos (contratos, propostas, atas) com preenchimento automático de campos variáveis. Templates podem ser criados a partir de documentos existentes ou do zero. Suporta variáveis como {{nome_cliente}}, {{valor}}, {{data}}.

#### Valor de Negócio

Reduz tempo de criação de documentos repetitivos. Garante padronização e compliance. Especialmente útil para vendas (propostas), jurídico (contratos padrão) e RH (cartas de oferta).

#### Escopo Técnico

**Backend**:

- Modelo `DocumentTemplate` com campos:
  - `organizationId`, `name`, `description`, `category`
  - `fileUrl` (template base), `variables` (JSON array)
  - `createdByMemberId`, `isPublic`, `departmentIds`
- Use case `GenerateDocumentFromTemplateUseCase`:
  - Parser de variáveis no template
  - Substituição de valores
  - Geração de novo documento
- Endpoints:
  - `POST /organizations/:orgId/templates`
  - `GET /organizations/:orgId/templates`
  - `POST /organizations/:orgId/templates/:id/generate`

**Frontend**:

- Página de biblioteca de templates
- Editor de template com preview
- Modal de geração: formulário com campos do template
- Galeria de templates públicos/compartilhados

#### Casos de Uso Principais

1. **Vendas**: Cria proposta a partir de template, preenche nome do cliente e valor
2. **RH**: Gera carta de oferta com dados do candidato
3. **Jurídico**: Cria contrato padrão de prestação de serviços

#### Riscos e Considerações

- Formatos suportados: começar com .docx, expandir para PDF
- Parser de variáveis pode ser complexo para casos avançados (condicionais, loops)
- Versionamento de templates (alterações afetam docs gerados?)

---

### 10. Auditoria e Compliance Avançado

**Prioridade**: Média  
**Status**: 🟡 Planejado  
**Estimativa**: L  
**Dependências**: Sistema de Logs

#### Descrição

Sistema completo de auditoria com log de todas as ações, relatórios de compliance (LGPD, ISO 27001), exportação para auditoria externa, alertas de ações suspeitas, e certificados de integridade de documentos.

#### Valor de Negócio

Essencial para empresas com requisitos regulatórios. Facilita auditorias externas. Previne e detecta acessos não autorizados. Demonstra compliance com LGPD. Pode ser diferencial para vendas enterprise.

#### Escopo Técnico

**Backend**:

- Modelo `AuditLog` com campos:
  - `organizationId`, `memberId`, `action`, `resourceType`, `resourceId`
  - `ipAddress`, `userAgent`, `changes` (JSON before/after)
  - `timestamp`, `severity`
- Modelo `ComplianceReport` para relatórios pré-gerados
- Modelo `DocumentIntegrity` com hash SHA-256 de documentos
- Endpoints:
  - `GET /organizations/:orgId/audit-logs`
  - `POST /organizations/:orgId/audit-logs/export`
  - `GET /organizations/:orgId/compliance/lgpd-report`
  - `POST /organizations/:orgId/documents/:docId/verify-integrity`
- Alertas automáticos para ações críticas (acesso fora do horário, downloads em massa)

**Frontend**:

- Página de audit logs com filtros avançados
- Visualização de before/after para mudanças
- Geração de relatórios de compliance
- Dashboard de segurança com alertas

#### Casos de Uso Principais

1. **Auditoria Externa**: Exporta logs de 1 ano para auditor ISO 27001
2. **LGPD**: Gera relatório de todos os acessos a dados de um titular
3. **Segurança**: Detecta que usuário baixou 100 documentos em 5 minutos, bloqueia

#### Riscos e Considerações

- Volume de logs cresce rapidamente, estratégia de retenção necessária
- Performance: queries em tabela de logs pode ser lenta, considerar banco separado
- Privacy vs Auditoria: equilibrar rastreamento com privacidade dos usuários

---

### 11. Tags Personalizadas

**Prioridade**: Média  
**Status**: 🟡 Planejado  
**Estimativa**: S  
**Dependências**: Nenhuma

#### Descrição

Sistema de tags livre e flexível para documentos. Usuários podem criar tags customizadas, buscar por tags, e ver documentos relacionados. Tags podem ser sugeridas automaticamente por IA baseado no conteúdo.

#### Valor de Negócio

Complementa organização por pastas com categorização transversal. Permite múltiplas dimensões de organização (por cliente, por projeto, por status). Implementação rápida com boa percepção de valor.

#### Escopo Técnico

**Backend**:

- Modelo `Tag` com campos:
  - `organizationId`, `name`, `color`, `createdByMemberId`
- Tabela de relacionamento `DocumentTag`:
  - `documentId`, `tagId`, `addedByMemberId`
- Endpoints:
  - `POST /organizations/:orgId/tags`
  - `GET /organizations/:orgId/tags`
  - `POST /organizations/:orgId/documents/:docId/tags`
  - `DELETE /organizations/:orgId/documents/:docId/tags/:tagId`
  - `GET /organizations/:orgId/documents/by-tag/:tagId`
- (Opcional) IA para sugestão: usar GPT para analisar conteúdo e sugerir tags

**Frontend**:

- Input de tags com autocomplete
- Visualização de tags no card do documento
- Filtro por tags na busca
- Página de gerenciamento de tags (criar, editar cor, deletar)

#### Casos de Uso Principais

1. **Multi-projeto**: Documento pode estar em pasta "Contratos" mas ter tags "Cliente X", "Projeto Y"
2. **Status**: Tags "Urgente", "Aguardando Revisão", "Arquivado"
3. **Categorização**: "Fiscal", "RH", "Jurídico" como tags além de estrutura de pastas

#### Riscos e Considerações

- Tags sem governança viram caos (200 tags similares), considerar autocomplete forte
- Performance: N:N relationship pode impactar queries, indexar bem

---

## 🔮 Baixa Prioridade

Funcionalidades de longo prazo que agregam valor mas requerem investimento significativo.

### 12. Integração com Sistemas Externos

**Prioridade**: Baixa  
**Status**: 🟡 Planejado  
**Estimativa**: XL  
**Dependências**: API REST bem documentada

#### Descrição

API REST pública documentada, webhooks para eventos importantes, integrações nativas com ferramentas populares (Google Drive, Dropbox, OneDrive, ERPs), e conectores para Zapier/Make.

#### Valor de Negócio

Transforma sistema em hub central conectado com ecossistema da empresa. Reduz silos de informação. Atrai clientes enterprise que precisam integrar com stack existente. Diferencial competitivo forte.

#### Escopo Técnico

**Backend**:

- Modelo `ApiKey` para autenticação de API externa
- Modelo `Webhook` para cadastro de callbacks
- Documentação OpenAPI completa (Swagger)
- SDKs em linguagens populares (Python, JavaScript, PHP)
- Conectores para:
  - Google Drive API (sync bidirecional)
  - Dropbox API
  - OneDrive API
  - ERPs (TOTVS, SAP) via APIs específicas
- Zapier/Make integration (OAuth flow)

**Frontend**:

- Página de gerenciamento de API keys
- Configuração de webhooks
- Marketplace de integrações
- Logs de chamadas de API

#### Casos de Uso Principais

1. **ERP Integration**: Novo cliente no ERP cria pasta automaticamente no Doc Era
2. **Backup**: Sincroniza documentos críticos com Google Drive como backup
3. **Automação**: Zapier monitora nova nota fiscal, envia para contabilidade via email

#### Riscos e Considerações

- Cada integração é um projeto separado, manutenção contínua necessária
- Rate limiting para prevenir abuso de API
- Versionamento de API para evitar breaking changes

---

### 13. Mobile Apps Nativos

**Prioridade**: Baixa  
**Status**: 🟡 Planejado  
**Estimativa**: XL  
**Dependências**: API REST

#### Descrição

Aplicativos nativos para iOS e Android com acesso completo ao sistema. Inclui scanner de documentos com câmera, notificações push nativas, assinatura de documentos, e download para visualização offline.

#### Valor de Negócio

Mobilidade para equipes em campo. Scanner elimina necessidade de scanners físicos. Essencial para vendas, consultoria, fiscalização. Aumenta uso e engajamento do sistema.

#### Escopo Técnico

**Backend**:

- Endpoints otimizados para mobile (payload reduzido)
- Sistema de push notifications (Firebase Cloud Messaging)
- Suporte a download offline com sincronização

**Frontend Mobile**:

- React Native ou Flutter para cross-platform
- Features principais:
  - Login e autenticação
  - Navegação de pastas e documentos
  - Scanner com OCR on-device
  - Visualizador de documentos
  - Assinatura digital
  - Notificações push
  - Modo offline

#### Casos de Uso Principais

1. **Vendedor**: Escaneia proposta assinada pelo cliente no local, faz upload instantâneo
2. **Consultor**: Revisa e aprova documentos no trânsito entre clientes
3. **Fiscal**: Recebe push de documento urgente, aprova pelo celular

#### Riscos e Considerações

- Investimento significativo: 3-6 meses de desenvolvimento
- Manutenção de 2 plataformas (iOS + Android)
- Approval process da App Store pode ser demorado
- Offline sync é complexo de implementar corretamente

---

### 14. Controle de Versões Avançado (Git-like)

**Prioridade**: Baixa  
**Status**: 🟡 Planejado  
**Estimativa**: XL  
**Dependências**: Sistema de Versionamento (já existe básico)

#### Descrição

Sistema de versionamento inspirado em Git com comparação visual (diff), merge de alterações, branches de documentos, pull requests para revisão, e rollback com um clique.

#### Valor de Negócio

Colaboração avançada em documentos. Múltiplas pessoas podem editar simultaneamente e depois fazer merge. Útil para documentos técnicos, manuais, políticas internas com muitos colaboradores.

#### Escopo Técnico

**Backend**:

- Algoritmo de diff para documentos (text diff, PDF diff visual)
- Modelo `DocumentBranch`
- Modelo `MergeRequest`
- Lógica de merge automático e detecção de conflitos

**Frontend**:

- Interface de comparação visual (side-by-side)
- Resolução de conflitos manual
- Timeline de branches

#### Casos de Uso Principais

1. **Manual Técnico**: 3 especialistas editam capítulos diferentes, fazem merge no final
2. **Política Interna**: RH propõe mudanças, jurídico revisa via pull request

#### Riscos e Considerações

- Complexidade altíssima para documentos binários (PDFs)
- UX precisa ser muito boa ou usuários não entenderão
- Pode ser overkill para maioria dos casos de uso

---

### 15. Módulo de Contratos

**Prioridade**: Baixa  
**Status**: 🟡 Planejado  
**Estimativa**: L  
**Dependências**: Sistema de Documentos, Lembretes

#### Descrição

Módulo especializado em gestão de contratos com status (ativo, vencido, em renovação), alertas de renovação, tracking de cláusulas importantes, relacionamento entre contratos e documentos anexos, e dashboard dedicado.

#### Valor de Negócio

Muito valioso para empresas com muitos contratos (locação, prestação de serviços, fornecimento). Previne renovações não desejadas e perda de prazos contratuais. Pode justificar tier de preço premium.

#### Escopo Técnico

**Backend**:

- Modelo `Contract` com campos:
  - `documentId`, `contractType`, `status`, `parties` (JSON)
  - `startDate`, `endDate`, `renewalNoticeDays`
  - `autoRenewal`, `value`, `currency`, `paymentTerms`
- Modelo `ContractClause` para tracking de cláusulas críticas
- Scheduled task para alertar renovações

**Frontend**:

- Dashboard de contratos
- Filtros por status
- Timeline de vencimentos
- Relacionamento com documentos anexos

#### Casos de Uso Principais

1. **Locação**: Alerta 60 dias antes de vencimento de contrato de aluguel
2. **Fornecimento**: Rastreia contratos com fornecedores, compara valores
3. **Prestação de Serviços**: Monitora SLAs contratuais

#### Riscos e Considerações

- Muito específico, pode não justificar desenvolvimento para base ampla de clientes
- Considerar como produto separado no futuro

---

### 16. OCR Inteligente com Machine Learning

**Prioridade**: Baixa  
**Status**: 🟡 Planejado  
**Estimativa**: XL  
**Dependências**: Sistema de OCR (já implementado)

#### Descrição

Evolução do OCR com machine learning treinado em documentos específicos da empresa. Extração customizada de campos (NF-e, XML), autocorreção de OCR baseado em histórico, reconhecimento avançado de tabelas, e aprendizado contínuo.

#### Valor de Negócio

OCR muito mais preciso e customizado. Automação completa de entrada de dados de notas fiscais e documentos estruturados. ROI alto para contabilidade e procurement.

#### Escopo Técnico

**Backend**:

- Treinamento de modelo ML customizado (TensorFlow/PyTorch)
- Pipeline de fine-tuning contínuo
- Detecção e extração de tabelas
- Parser específico para NF-e, CT-e, etc.

**Frontend**:

- Interface de correção de OCR (feedback loop para treinamento)
- Visualização de campos extraídos com confiança

#### Casos de Uso Principais

1. **Contabilidade**: Extrai automaticamente todos os campos de nota fiscal para ERP
2. **Logística**: Lê CT-e e popula sistema de tracking
3. **RH**: Extrai dados de CNH, RG automaticamente

#### Riscos e Considerações

- Requer expertise em ML, considerar contratar especialista
- Dados de treinamento podem ter viés ou erros
- Custo de infraestrutura para treinamento (GPUs)

---

### 17. Gestão de Projetos Leve

**Prioridade**: Baixa  
**Status**: 🟡 Planejado  
**Estimativa**: L  
**Dependências**: Sistema de Documentos, Departamentos

#### Descrição

Organização de documentos por projeto, timeline de entregas, alocação de equipe, budget tracking básico, e relatórios por projeto. Não é um PM completo (não compete com Asana/Jira), mas adiciona contexto de projeto aos documentos.

#### Valor de Negócio

Útil para consultorias e agências que trabalham por projeto. Contexto adicional para organização. Documentos não ficam soltos, ficam ligados a projetos com datas e responsáveis.

#### Escopo Técnico

**Backend**:

- Modelo `Project` com campos:
  - `organizationId`, `name`, `description`, `status`
  - `startDate`, `endDate`, `budget`, `clientName`
  - `teamMemberIds`
- Relacionamento `ProjectDocument`
- Dashboard de projetos

**Frontend**:

- Página de projetos
- Atribuir documentos a projetos
- Filtros por projeto na busca

#### Casos de Uso Principais

1. **Consultoria**: Organiza todos os documentos do Projeto X com Cliente Y
2. **Agência**: Rastreia entregas e aprovações por projeto
3. **Construção**: Documenta cada fase da obra como projeto separado

#### Riscos e Considerações

- Pode confundir usuários se não for claro que é complementar, não substituto de PM tool
- Escopo pode crescer demais se não tomar cuidado (não virar Asana clone)

---

## ⚡ Quick Wins

Funcionalidades rápidas de implementar com boa percepção de valor.

### 18. Favoritos e Recentes

**Prioridade**: Quick Win  
**Status**: 🟡 Planejado  
**Estimativa**: S  
**Dependências**: Nenhuma

#### Descrição

Permite marcar documentos como favoritos e visualiza lista de documentos recentemente acessados. Acesso rápido na sidebar ou dashboard.

#### Valor de Negócio

Melhora produtividade para documentos acessados frequentemente. Esperado por usuários (feature padrão). Implementação trivial.

#### Escopo Técnico

**Backend**:

- Campo `isFavorite` em `DocumentMember` (já existe relacionamento?)
- Ou modelo `FavoriteDocument`:
  - `documentId`, `memberId`, `favoritedAt`
- Tracking de acessos: campo `lastAccessedAt` em relacionamento
- Endpoints:
  - `POST /organizations/:orgId/documents/:docId/favorite`
  - `GET /organizations/:orgId/documents/favorites`
  - `GET /organizations/:orgId/documents/recent`

**Frontend**:

- Ícone de estrela no card do documento
- Seção "Favoritos" na sidebar
- Seção "Recentes" na dashboard

#### Casos de Uso Principais

1. **Acesso Rápido**: Usuário marca 5 documentos mais usados como favoritos
2. **Histórico**: Usuário volta para documento que editou ontem via "Recentes"

#### Riscos e Considerações

- "Recentes" precisa ser por usuário, não global
- Limite de favoritos? (50-100 para não virar bagunça)

---

### 19. Modo Escuro

**Prioridade**: Quick Win  
**Status**: 🟡 Planejado  
**Estimativa**: S  
**Dependências**: Nenhuma (já existe suporte no design system?)

#### Descrição

Tema escuro para toda aplicação. Toggle na configuração do usuário para alternar entre claro/escuro. Respeita preferência do sistema operacional.

#### Valor de Negócio

Feature muito solicitada, melhora conforto visual. Implementação rápida se design system já tiver suporte. Mostra atenção a detalhes de UX.

#### Escopo Técnico

**Backend**:

- Campo `theme` em `User`: "light", "dark", "system"

**Frontend**:

- Se usando Tailwind: `dark:` classes já existentes
- Toggle em settings
- Persistir preferência em localStorage + backend
- Lógica para detectar preferência do OS

#### Casos de Uso Principais

1. **Conforto Visual**: Usuário trabalha à noite, ativa modo escuro
2. **Economia de Bateria**: Em OLED screens, modo escuro economiza bateria

#### Riscos e Considerações

- Todos os componentes precisam ter suporte a dark mode
- Testar contraste de cores para acessibilidade

---

### 20. Exportação em Massa

**Prioridade**: Quick Win  
**Status**: 🟡 Planejado  
**Estimativa**: S  
**Dependências**: Sistema de Armazenamento

#### Descrição

Exportar múltiplos documentos de uma vez, download de pasta inteira como ZIP, e exportação de metadados em CSV/JSON para backup ou análise externa.

#### Valor de Negócio

Facilita backup, migração, e compartilhamento de múltiplos documentos. Feature útil para offboarding de clientes ou compliance.

#### Escopo Técnico

**Backend**:

- Endpoint `POST /organizations/:orgId/documents/export`:
  - Recebe array de documentIds
  - Gera ZIP com todos os arquivos
  - Retorna URL temporária para download
- Endpoint `POST /organizations/:orgId/folders/:folderId/export`
- Endpoint `GET /organizations/:orgId/documents/metadata/export`:
  - Exporta CSV com metadados (nome, data, tamanho, departamentos, etc.)
- Scheduled task para limpar ZIPs temporários

**Frontend**:

- Seleção múltipla de documentos (checkbox)
- Botão "Exportar Selecionados"
- Opção "Download como ZIP" no menu de pasta
- Opção "Exportar Metadados" com escolha de formato

#### Casos de Uso Principais

1. **Backup**: Empresa exporta todos os documentos do projeto X antes de arquivar
2. **Migração**: Cliente cancela assinatura, exporta tudo antes de sair
3. **Análise**: Export metadados em CSV para analisar em Excel

#### Riscos e Considerações

- ZIPs muito grandes podem travar servidor, limitar tamanho ou usar processamento assíncrono
- Rate limiting para prevenir download em massa abusivo
- Links temporários de download devem expirar (24h)

---

## 🎯 Priorização Recomendada

### Fase 1 - Fundação (Q1 2024)

1. ✅ **Lixeira com Recuperação** (1 semana) - Rápido, essencial - **CONCLUÍDO**
2. **Lembretes e Datas** (1 semana) - Expande feature já existente
3. **Favoritos e Recentes** (2 dias) - Quick win
4. **Modo Escuro** (2 dias) - Quick win
5. **Exportação em Massa** (3 dias) - Quick win

**Resultado**: 3 quick wins + 1 feature essencial em ~2 semanas (1 feature já concluída)

### Fase 2 - Colaboração (Q2 2024)

6. **Comentários e Anotações** (2-3 semanas) - Aumenta engajamento
7. **Compartilhamento Externo** (2-3 semanas) - Resolve dor real
8. **Tags Personalizadas** (1 semana) - Complementa organização

**Resultado**: Colaboração forte em ~6 semanas

### Fase 3 - Automação (Q3 2024)

9. **Templates de Documentos** (1 semana) - Reduz trabalho repetitivo
10. ✅ **Workflows de Aprovação** (4+ semanas) - Feature complexa mas valiosa - **CONCLUÍDO**

**Resultado**: Automação que economiza horas em ~5 semanas (1 feature já concluída)

### Fase 4 - Diferenciação (Q4 2024)

11. **Assinatura Eletrônica** (4+ semanas) - Feature "wow"
12. **Dashboard de Analytics** (2-3 semanas) - Visibilidade

**Resultado**: Diferenciais competitivos em ~7 semanas

### Fase 5 - Enterprise (2025)

13. **Auditoria e Compliance** (2-3 semanas)
14. **Busca Inteligente Expandida** (2-3 semanas)
15. **Módulo de Contratos** (2-3 semanas)

### Fase 6 - Expansão (2025+)

16. **Integrações Externas** (contínuo)
17. **Mobile Apps** (3-6 meses)
18. **OCR com ML** (2-3 meses)
19. **Controle de Versões Avançado** (4+ semanas)
20. **Gestão de Projetos** (2-3 semanas)

---

## 📈 Métricas de Sucesso

Para cada funcionalidade implementada, medir:

### Métricas de Adoção

- **% de usuários que usam a feature** (meta: >40% em 30 dias)
- **Frequência de uso** (diário, semanal, mensal)
- **Tempo até primeira utilização** após onboarding

### Métricas de Valor

- **Redução de tempo** em tarefas específicas (ex: 50% menos tempo para aprovar documentos)
- **Volume de uso** (ex: 1000 documentos assinados/mês)
- **NPS específico da feature** ("Quão provável você é de recomendar a assinatura eletrônica?")

### Métricas de Negócio

- **Aumento de conversão** trial → paid (features que aumentam conversão)
- **Redução de churn** (features que aumentam retenção)
- **Upsell opportunities** (features premium que justificam upgrade)

### Exemplos de Metas por Feature

| Feature                  | Métrica Primária                      | Meta |
| ------------------------ | ------------------------------------- | ---- |
| Lembretes                | % de datas com lembretes configurados | >60% |
| Compartilhamento Externo | Shares criados/org/mês                | >10  |
| Comentários              | Documentos com comentários            | >30% |
| Workflows                | Docs em workflow/total docs           | >25% |
| Assinatura Eletrônica    | Documentos assinados/mês              | >50  |
| Templates                | Docs gerados de templates             | >20% |
| Analytics                | Admins que acessam dashboard/semana   | >80% |

---

## 🚀 Próximos Passos

### Para Implementar uma Funcionalidade

1. **Refinamento**
   - Revisar esta documentação
   - Criar wireframes/mockups no Figma
   - Validar com stakeholders/usuários

2. **Planejamento Técnico**
   - Quebrar em tasks menores (GitHub Issues)
   - Estimar esforço por task
   - Identificar riscos técnicos

3. **Desenvolvimento**
   - Criar branch feature
   - Implementar backend + testes
   - Implementar frontend + testes
   - Code review

4. **Lançamento**
   - Deploy em staging
   - Testes de QA
   - Beta com grupo selecionado
   - Deploy em produção
   - Anunciar feature (email, in-app notification)

5. **Acompanhamento**
   - Monitorar métricas por 30 dias
   - Coletar feedback
   - Iterar baseado em dados

### Modelo de Issue no GitHub

```markdown
## [Feature Name]

**Prioridade**: [Alta/Média/Baixa]
**Estimativa**: [S/M/L/XL]

### Descrição

[Copy da descrição desta documentação]

### Acceptance Criteria

- [ ] Backend: endpoints implementados e testados
- [ ] Frontend: componentes implementados
- [ ] Testes unitários: cobertura >80%
- [ ] Testes E2E: fluxos principais cobertos
- [ ] Documentação: API docs atualizados
- [ ] Deploy: feature em produção
- [ ] Métricas: tracking implementado

### Technical Tasks

- [ ] [Task 1]
- [ ] [Task 2]
      ...

### References

- Design: [Figma link]
- Roadmap: ROADMAP.md #[número da feature]
```

---

## 📚 Recursos Adicionais

### Documentação Relacionada

- [SYSTEM_OVERVIEW.md](./SYSTEM_OVERVIEW.md) - Visão geral do sistema
- [TASK_SCHEDULING_SYSTEM.md](./TASK_SCHEDULING_SYSTEM.md) - Sistema de tarefas assíncronas
- [terraform/README.md](./terraform/README.md) - Infraestrutura

### Ferramentas e Integrações Mencionadas

- **Assinatura Eletrônica**: [DocuSign](https://developers.docusign.com/), [ClickSign](https://developers.clicksign.com/)
- **OCR**: [Tesseract](https://github.com/tesseract-ocr/tesseract) (já em uso), [AWS Textract](https://aws.amazon.com/textract/)
- **Busca Semântica**: [OpenAI Embeddings](https://platform.openai.com/docs/guides/embeddings)
- **PDF Processing**: [PDF.js](https://mozilla.github.io/pdf.js/), [react-pdf](https://github.com/wojtekmaj/react-pdf)
- **Calendário**: [Google Calendar API](https://developers.google.com/calendar), [Microsoft Graph API](https://learn.microsoft.com/en-us/graph/api/overview)
- **Integrações**: [Zapier Platform](https://platform.zapier.com/), [Make](https://www.make.com/en/integrations)

---

**Última Atualização**: 2024  
**Versão**: 1.0  
**Contato**: [Seu Email/Slack]

_Este roadmap é um documento vivo e deve ser atualizado conforme prioridades mudam e funcionalidades são implementadas._
