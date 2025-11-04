# Visão Geral do Sistema

Nome: Doc Era

## Sobre o Sistema

Sistema de gestão empresarial multi-tenant que oferece ferramentas completas para gerenciamento de documentos, colaboração entre equipes e controle de acesso granular. Projetado para empresas que precisam organizar documentos, gerenciar membros e departamentos com segurança e flexibilidade.

### Propósito

Centralizar a gestão documental e administrativa da empresa em uma plataforma única, com controle total sobre quem tem acesso ao quê, sistema de assinaturas flexível e armazenamento escalável na nuvem.

## Funcionalidades Principais

### 1. Gestão de Usuários e Autenticação

O sistema oferece controle completo sobre acesso e segurança:

- **Registro de Usuários**: Processo simples de criação de conta
- **Login Seguro**: Autenticação com email e senha
- **Verificação de Email**: Confirmação automática de contas
- **Recuperação de Senha**: Processo seguro de redefinição
- **Perfis Personalizáveis**: Cada usuário pode gerenciar suas informações

**Valor de Negócio**: Segurança garantida com autenticação robusta e processo de onboarding simplificado.

### 2. Gestão de Organizações

Cada empresa opera de forma independente e isolada:

- **Múltiplas Organizações**: Usuários podem fazer parte de várias empresas
- **Sistema de Convites**: Convide novos membros por email com controle de acesso
- **Gestão de Membros**: Visualize todos os colaboradores e suas funções
- **Configurações Personalizadas**: Cada organização tem suas próprias configurações
- **Onboarding Automático**: Processo guiado para novos membros

**Valor de Negócio**: Isolamento completo entre organizações garante privacidade e segurança dos dados empresariais.

### 3. Sistema de Permissões Avançado

Controle granular sobre quem pode fazer o quê:

- **Permission Sets**: Conjuntos de permissões personalizáveis (ex: "Gerente", "Colaborador", "Visualizador")
- **Permissões Granulares**: Controle por módulo e ação específica
  - Gestão de documentos (criar, editar, excluir, visualizar)
  - Gestão de membros (convidar, remover, editar permissões)
  - Gestão de departamentos
  - Gestão de produtos e assinaturas
  - Configurações da organização
- **Atribuição Flexível**: Membros podem ter múltiplos permission sets
- **Hierarquia Clara**: Permissões pré-configuradas com opção de customização

**Valor de Negócio**: Segurança máxima com controle fino sobre acesso a informações sensíveis. Cada membro vê e faz apenas o que precisa.

### 4. Gestão de Documentos

Sistema completo de gerenciamento documental:

- **Upload de Documentos**: Envie arquivos de qualquer tipo e tamanho
- **Versionamento Automático**: Histórico completo de alterações com possibilidade de restauração
- **Organização em Pastas**: Estrutura hierárquica para organização lógica
- **Histórico de Versões**: Visualize todas as versões anteriores e quem fez cada alteração
- **Compartilhamento por Departamento**: Controle quais departamentos têm acesso a cada documento
- **Controle de Acesso**: Integração com sistema de permissões
- **Metadados**: Adicione descrições, tags e informações contextuais
- **Busca Avançada**: Encontre documentos rapidamente por nome, descrição ou conteúdo (com produto de Busca Inteligente)

**Valor de Negócio**: Reduz tempo de busca por documentos, elimina perda de informações importantes e mantém histórico completo para auditoria e compliance.

### 5. Sistema de Comentários e Colaboração

Sistema completo de comunicação contextualizada em documentos:

- **Comentários em Documentos**: Adicione comentários diretamente vinculados aos documentos
- **Threads de Discussão**: Responda comentários criando conversas organizadas
- **Menções (@)**: Mencione colegas para trazê-los para a discussão
  - Autocomplete inteligente ao digitar @
  - Busca por nome do membro
  - Notificação automática quando mencionado
- **Editor Rico**: Suporte a Markdown para formatação
  - **Negrito**, _itálico_, listas e links
  - Preview em tempo real do comentário formatado
- **Vinculação a Versões**: Comente em versões específicas do documento
- **Sistema de Resolução**: Marque comentários como resolvidos quando o assunto foi tratado
  - Resolução em cascata (resolver pai resolve todas as respostas)
  - Histórico de quem resolveu e quando
- **Filtros Avançados**:
  - Por versão do documento
  - Por status (todos, abertos, resolvidos)
  - Contador em tempo real
- **Controle de Autoria**: Apenas o autor pode editar ou deletar seus comentários
- **Soft Delete**: Comentários com respostas são marcados como deletados mas mantidos para preservar contexto
- **Sidebar Integrada**: Interface fluida sem sair da visualização do documento

**Como Funciona**:

1. **Adicionar Comentário**: Clique no botão "Comentários" no painel do documento
2. **Escrever**: Use o editor rico com suporte a Markdown e menções
3. **Mencionar**: Digite @ e selecione um colega para notificá-lo
4. **Responder**: Crie threads de discussão respondendo comentários existentes
5. **Acompanhar**: Filtre por status e versão para ver apenas o que importa
6. **Resolver**: Marque como resolvido quando o assunto foi tratado

**Exemplo Prático**: Ao revisar um contrato, o jurídico comenta "Verificar cláusula 5.2 @[João Silva] precisa aprovar este valor" na versão 3 do documento. João recebe uma notificação, responde concordando, e o comentário é marcado como resolvido. Todo o histórico fica registrado junto ao documento.

**Valor de Negócio**: Elimina comunicação fragmentada por email, WhatsApp ou Slack sobre documentos. Todo contexto da discussão fica registrado junto ao documento específico, facilitando auditoria e onboarding de novos membros. Reduz mal-entendidos e aumenta colaboração entre equipes. Rastreabilidade completa de decisões tomadas sobre cada documento.

### 6. Gestão de Departamentos

Organize sua empresa por áreas:

- **Criação de Departamentos**: Estruture sua organização (ex: RH, Financeiro, TI, Vendas)
- **Associação de Membros**: Vincule colaboradores aos seus departamentos
- **Permissões por Departamento**: Controle acesso a documentos e funcionalidades por área
- **Hierarquia Organizacional**: Visualize a estrutura da empresa

**Valor de Negócio**: Facilita organização interna e compartilhamento de documentos entre áreas específicas, respeitando a estrutura organizacional.

### 7. Sistema de Produtos e Assinaturas

Modelo de negócio flexível e escalável:

- **Catálogo de Produtos**: Diferentes módulos e funcionalidades disponíveis
- **Assinaturas Customizáveis**: Adicione ou remova produtos conforme necessidade
- **Período de Trial**: Experimente o sistema antes de ativar pagamentos
- **Ativação Simples**: Interface amigável para gerenciar sua assinatura
- **Gerenciamento de Produtos Ativos**: Adicione ou remova módulos a qualquer momento
- **Cancelamento Flexível**: Cancele ao fim do período pago sem perder acesso imediato
- **Reativação**: Volte a usar o sistema quando quiser

**Valor de Negócio**: Pague apenas pelo que usar. Comece pequeno e escale conforme sua empresa cresce, sem contratos inflexíveis.

### 8. Pagamentos e Faturamento

Sistema de cobrança transparente e automatizado:

- **Integração com Stripe**: Processamento de pagamentos seguro e confiável
- **Cobranças Recorrentes**: Pagamentos automáticos mensais
- **Múltiplos Métodos de Pagamento**: Cartão de crédito e outros métodos suportados pelo Stripe
- **Histórico Completo**: Visualize todas as transações
- **Modelo de Precificação Inteligente**:
  - Taxa fixa por produto/módulo
  - Cobrança adicional por uso de armazenamento (overage)
  - Precificação por tier (quanto mais usa, mais econômico fica)
- **Faturas Automáticas**: Receba por email automaticamente

**Valor de Negócio**: Transparência total nos custos, sem surpresas. Modelo escalável que cresce com sua empresa.

### 9. Sistema de Armazenamento

Armazenamento seguro e escalável na nuvem:

- **Upload de Arquivos**: Envie arquivos de qualquer tipo
- **Armazenamento Seguro**: Dados criptografados e protegidos
- **Tracking de Uso**: Monitore quanto espaço sua organização está usando
- **URLs Temporárias**: Compartilhe arquivos com links seguros e temporários
- **Backup Automático**: Seus dados sempre seguros
- **Storage Overage**: Pague apenas pelo que exceder o plano incluído

**Valor de Negócio**: Não se preocupe com limite de armazenamento. Use o quanto precisar e pague de forma proporcional.

### 10. Sistema de Tarefas Agendadas

Automação de processos internos:

- **Agendamento de Tarefas**: Programe ações automáticas
- **Monitoramento em Tempo Real**: Veja status de execução
- **Logs Detalhados**: Histórico completo de todas as execuções
- **Retry Automático**: Sistema tenta novamente em caso de falhas temporárias
- **Notificações**: Alertas sobre falhas ou conclusões importantes

**Valor de Negócio**: Automatize processos repetitivos como relatórios, sincronizações e cálculos, reduzindo trabalho manual.

### 11. Busca Inteligente (Document Intelligence)

Sistema avançado de extração e busca de conteúdo em documentos:

- **OCR (Reconhecimento Óptico de Caracteres)**: Extrai texto de documentos escaneados e imagens
- **Suporte a Múltiplos Formatos**:
  - PDFs com texto nativo ou escaneados
  - Imagens (JPEG, PNG, etc.)
  - Documentos Word (.docx)
  - Arquivos de texto (.txt)
- **Extração Automática**: Processamento assíncrono de documentos ao fazer upload
- **Busca no Conteúdo**: Encontre documentos não apenas pelo nome, mas pelo que está escrito dentro deles
- **Full-Text Search**: Busca inteligente em português usando PostgreSQL
- **Snippets Destacados**: Veja trechos relevantes do conteúdo com as palavras buscadas em destaque
- **Métricas de Qualidade**: Rastreamento de confiança do OCR e tempo de processamento
- **Cobrança por Uso**: Sistema de tracking por páginas processadas
- **Status Transparente**: Acompanhe o status do processamento (pendente, processando, concluído, falha)
- **Extração Automática de Datas**: Sistema identifica e sugere datas importantes encontradas nos documentos
  - Detecção inteligente de datas futuras
  - Reconhecimento de múltiplos formatos (DD/MM/YYYY, DD de MMMM de YYYY, etc.)
  - Sugestão de rótulos contextuais (Vencimento, Prazo, Validade, etc.)
  - Score de confiança para cada data encontrada
  - Interface visual para aceitar ou rejeitar sugestões
  - Notificação automática quando novas datas são encontradas

**Como Funciona**:

1. **Upload de Documento**: Ao enviar um arquivo, o sistema verifica se a organização tem o produto ativo
2. **Processamento Assíncrono**: Uma tarefa em background processa o documento usando Tesseract OCR
3. **Extração de Texto**: O sistema extrai todo o texto do documento, página por página
4. **Armazenamento Indexado**: O conteúdo é salvo e indexado para busca rápida
5. **Busca Avançada**: Use a busca normal, e o sistema automaticamente procura também dentro do conteúdo dos arquivos
6. **Resultados Enriquecidos**: Veja snippets destacando onde o termo foi encontrado dentro do documento

**Extração de Datas Importantes**:

Além de extrair o texto, o sistema também identifica automaticamente datas importantes:

1. **Análise Automática**: Após o OCR, um processo identifica padrões de data no texto extraído
2. **Filtragem Inteligente**: Apenas datas futuras são sugeridas
3. **Contextualização**: Para cada data, o sistema:
   - Captura o texto ao redor para contexto
   - Identifica palavras-chave (vencimento, prazo, validade)
   - Sugere um rótulo apropriado
   - Calcula um score de confiança
4. **Revisão pelo Usuário**: Datas aparecem como sugestões no painel do documento
5. **Aceitar ou Rejeitar**:
   - Aceitar: Data é adicionada às "Datas Importantes" (pode editar o rótulo)
   - Rejeitar: Marca como não relevante (pode adicionar motivo)
6. **Notificação**: Usuário recebe notificação quando novas datas são encontradas

**Exemplo Prático**: Ao escanear uma conta de luz, o sistema automaticamente encontra a data de vencimento e sugere "Vencimento - 15/12/2024", permitindo que você aceite com um clique e configure lembretes.

**Valor de Negócio**: Transforme documentos físicos escaneados em conteúdo pesquisável. Economize horas de trabalho manual procurando informações em pilhas de documentos. Encontre qualquer informação em segundos, mesmo que esteja dentro de um PDF escaneado de 100 páginas. Nunca mais perca um prazo importante - o sistema identifica e sugere datas automaticamente.

### 12. Sistema de Aprovações e Workflows

Sistema completo de aprovações de documentos com workflows configuráveis:

- **Políticas de Aprovação Customizáveis**: Crie regras que definem quando e como documentos devem ser aprovados
- **Triggers Automáticos**: Aprovações iniciadas automaticamente baseadas em regras (tipo de documento, pasta, etc.)
- **Múltiplos Níveis de Aprovação**: Configure múltiplos papéis aprovadores (Revisor, Aprovador, Responsável)
  - Cada nível pode ter múltiplos membros
  - Ordem sequencial de aprovação
  - Controle de quem pode aprovar em cada etapa
- **Filtros Avançados**: Políticas se aplicam baseadas em:
  - Pastas específicas
  - Tipos de documento
  - Qualquer combinação de critérios
- **Notificações Automáticas**: Sistema envia notificações quando:
  - Nova aprovação é solicitada
  - Aprovação é concedida ou rejeitada
  - Workflow é concluído
- **Histórico Completo**: Rastreamento de todas as ações de aprovação
  - Quem aprovou/rejeitou
  - Quando e por quê
  - Comentários em cada etapa
- **Delegação**: Responsáveis podem delegar aprovações para outros membros
- **Gestão de Políticas**: Interface completa para criar, editar e gerenciar políticas
  - Ativar/desativar políticas
  - Visualizar histórico de uso
  - Configuração granular de permissões

**Como Funciona**:

1. **Criar Política**: Administrador cria uma política de aprovação definindo:
   - Nome e descrição
   - Filtros (pastas, tipos de documento)
   - Papéis aprovadores (Revisor → Aprovador → Responsável)
   - Membros em cada papel
   - Se será ativada automaticamente ou manualmente

2. **Upload de Documento**: Quando um documento é criado:
   - Sistema verifica políticas aplicáveis
   - Se houver política com trigger automático, inicia aprovação automaticamente
   - Caso contrário, aprovação pode ser iniciada manualmente

3. **Fluxo de Aprovação**: Documento passa por cada nível:
   - Revisor analisa e aprova/rejeita
   - Após aprovação do revisor, vai para Aprovador
   - Após aprovação do aprovador, vai para Responsável
   - Cada membro pode adicionar comentários

4. **Ações Disponíveis**:
   - **Aprovar**: Avança documento para próximo nível
   - **Rejeitar**: Bloqueia workflow com justificativa
   - **Delegar**: Transfere responsabilidade para outro membro

5. **Notificações**: Todos os envolvidos recebem notificações in-app
   - Quando têm nova aprovação pendente
   - Quando workflow em que participam é atualizado
   - Quando workflow é concluído

6. **Monitoramento**: Interface mostra:
   - Status atual de cada aprovação
   - Quem já aprovou
   - Quem está pendente
   - Histórico completo de ações

**Exemplo Prático**: Empresa configura política "Contratos acima de R$ 10.000" que requer aprovação de Jurídico (revisor), CFO (aprovador) e CEO (responsável). Ao fazer upload de contrato na pasta "Contratos/Alto Valor", o sistema automaticamente:

1. Notifica equipe jurídica para revisão
2. Após aprovação do jurídico, notifica CFO
3. Após aprovação do CFO, notifica CEO
4. CEO aprova e documento é marcado como aprovado
5. Todos recebem notificação de conclusão

**Casos de Uso Comuns**:

- **Contratos Comerciais**: Vendas cria → Jurídico revisa → Financeiro aprova → Diretoria assina
- **Documentos Financeiros**: Solicitante envia → Gestor aprova → Financeiro processa
- **Políticas Internas**: RH propõe → Jurídico revisa → Diretoria aprova
- **Documentos de Compliance**: Área técnica cria → Compliance revisa → Diretoria homologa

**Valor de Negócio**: Automatiza processos de aprovação que antes eram feitos por email ou papel. Elimina gargalos, aumenta rastreabilidade e transparência. Garante que documentos importantes passem pelas pessoas certas antes de serem finalizados. Essencial para compliance, auditoria e controle de qualidade. Reduz drasticamente o tempo de ciclo de aprovação e elimina documentos "esquecidos".

### 13. Dashboard Administrativo

Painel completo para gestão do sistema:

- **Visão Geral**: Métricas e indicadores principais
- **Gestão Global de Usuários**: Administre todas as contas
- **Gestão de Produtos**: Crie e edite produtos disponíveis no catálogo
- **Gestão de Assinaturas**: Visualize todas as assinaturas ativas
- **Relatórios de Pagamentos**: Acompanhe receitas e transações
- **Sincronização com Stripe**: Mantenha produtos e preços atualizados
- **Gestão de Permissões**: Configure permission sets do sistema

**Valor de Negócio**: Controle total sobre o sistema para administradores, com visibilidade completa de operações e finanças.

### 14. Sistema de Assinaturas Digitais

Sistema completo de assinaturas digitais com validade jurídica para documentos eletrônicos:

- **Assinaturas com Certificados Digitais**: Suporte completo a certificados ICP-Brasil (e-CPF, e-CNPJ)
  - Certificados de usuários (upload via plataforma)
  - Certificado da plataforma (para assinaturas automáticas)
  - Validação automática de certificados
  - Suporte a formato P12/PFX
- **Múltiplos Signatários**: Configure documentos com vários assinantes
  - Defina ordem de assinatura (sequencial)
  - Cada signatário recebe convite por email
  - Status em tempo real de cada assinatura
  - Controle de quem já assinou e quem está pendente
- **Posicionamento Customizado**: Escolha onde cada assinatura aparecerá no documento
  - Interface visual para posicionar assinaturas
  - Múltiplas páginas suportadas
  - Tamanho e posição personalizáveis
  - Preview em tempo real
- **Dupla Autenticação**: Dois métodos de assinatura disponíveis
  - **Email/Senha**: Token único enviado por email, autenticação simples
  - **Certificado Digital**: Upload de certificado ICP-Brasil para máxima segurança
- **Assinatura Completa**: Cada documento assinado contém
  - Assinatura visual (box com informações do signatário)
  - Assinatura criptográfica (padrão PAdES)
  - Hash SHA-256 do documento
  - Timestamp de assinatura
  - Informações de rastreamento (IP, geolocalização, user agent)
- **Histórico e Rastreabilidade**: Registro completo de todas as ações
  - Quem assinou, quando e de onde
  - Método de autenticação utilizado
  - IP address e localização geográfica
  - Dispositivo e navegador utilizado
  - Hash do documento antes e depois
- **Documentos Assinados**: Geração automática de PDF final
  - Todas as assinaturas visuais no documento
  - Assinatura digital criptográfica válida
  - Hash final para verificação de integridade
  - Verificável em Adobe Acrobat Reader
  - Armazenamento seguro e versionado

**Como Funciona**:

1. **Criar Solicitação**: Usuário seleciona documento e define signatários
   - Adiciona nome e email de cada assinante
   - Define ordem de assinatura
   - Configura método de autenticação permitido

2. **Posicionar Assinaturas** (Opcional): Interface visual para definir onde cada assinatura aparecerá
   - Visualize o PDF página por página
   - Clique para posicionar cada assinatura
   - Arraste para reposicionar
   - Sistema salva coordenadas exatas

3. **Envio de Convites**: Sistema envia email para cada signatário
   - Link único e seguro
   - Token de acesso temporário
   - Instruções claras
   - Prazo de validade configurável

4. **Autenticação do Signatário**: Ao acessar o link
   - Visualiza o documento
   - Escolhe método de autenticação (email/senha ou certificado)
   - Sistema valida identidade
   - Registra dados de rastreamento

5. **Assinatura**: Após autenticação
   - Signatário revisa o documento
   - Confirma assinatura
   - Sistema registra todas as informações
   - Status atualizado em tempo real

6. **Próximo Signatário**: Se houver mais assinantes
   - Sistema notifica automaticamente o próximo
   - Processo se repete até todos assinarem
   - Dashboard mostra progresso em tempo real

7. **Geração do Documento Final**: Quando todos assinarem
   - Sistema adiciona todas as assinaturas visuais ao PDF
   - Aplica assinatura digital criptográfica
   - Calcula hash SHA-256 final
   - Armazena documento assinado
   - Notifica todos os envolvidos

**Exemplo Prático**: Empresa envia contrato para 3 assinantes: Cliente, Testemunha e Diretor. Sistema envia email ao Cliente, que acessa, autentica com certificado digital e assina. Automaticamente, Testemunha recebe convite, acessa, autentica com email/senha e assina. Por fim, Diretor recebe convite, autentica com certificado e assina. Sistema gera PDF final com as 3 assinaturas visuais e assinatura digital criptográfica, todos recebem notificação e podem baixar o documento assinado.

**Casos de Uso Comuns**:

- **Contratos Comerciais**: Feche negócios sem reuniões presenciais, com validade jurídica total
- **Documentos Trabalhistas**: Contratos de trabalho, termos de rescisão, acordos coletivos
- **Propostas e Acordos**: Propostas comerciais, memorandos de entendimento, termos de parceria
- **Documentos Financeiros**: Contratos de empréstimo, notas promissórias, garantias
- **Aprovações Formais**: Atas de reunião, deliberações, termos de consentimento
- **Documentos de Compliance**: Políticas internas, termos de confidencialidade, acordos de NDA

**Valor de Negócio**: Elimina completamente a necessidade de impressão, digitalização e envio físico de documentos para assinatura. Assinaturas possuem validade jurídica plena no Brasil (Lei 14.063/2020). Rastreabilidade completa com registro de IP, localização e horário. Reduz tempo de ciclo de assinatura de semanas (correio) para horas ou minutos. Reduz custos com papel, impressão, correio e armazenamento físico. Aumenta segurança com certificados digitais ICP-Brasil. Facilita auditoria e compliance com histórico completo e imutável. Melhora experiência do cliente com processo 100% digital.

## Benefícios do Sistema

### Centralização

- **Ponto Único de Verdade**: Todos os documentos e informações em um só lugar
- **Redução de Silos**: Informação fluindo entre departamentos de forma controlada
- **Histórico Completo**: Auditoria e rastreabilidade de todas as ações

### Segurança e Controle

- **Controle Granular**: Defina exatamente quem pode fazer o quê
- **Auditoria**: Rastreie todas as ações importantes
- **Compliance**: Atenda requisitos de segurança e privacidade de dados
- **Isolamento**: Dados de cada organização completamente separados

### Escalabilidade

- **Cresça sem Limites**: Sistema suporta crescimento de usuários e dados
- **Performance**: Resposta rápida mesmo com grandes volumes
- **Armazenamento Flexível**: Pague apenas pelo que usar
- **Adição de Módulos**: Expanda funcionalidades conforme necessidade

### Flexibilidade no Negócio

- **Modelo de Assinatura**: Comece pequeno, cresça conforme precisar
- **Trial Period**: Experimente antes de comprar
- **Sem Contratos Longos**: Cancele quando quiser
- **Precificação Justa**: Baseada em uso real, não em estimativas

### Eficiência Operacional

- **Menos Tempo em Busca**: Encontre documentos rapidamente
- **Automação**: Tarefas repetitivas executadas automaticamente
- **Colaboração**: Equipes trabalham melhor juntas
- **Onboarding Rápido**: Novos membros produzem mais rápido

## Modelo de Precificação

O sistema utiliza um modelo transparente e escalável:

### Taxa Base

- Cada produto/módulo tem uma taxa fixa mensal
- Escolha quais funcionalidades sua empresa precisa

### Produtos Disponíveis

**Gestão de Documentos (Base)**:

- Taxa fixa mensal
- Inclui versionamento, organização em pastas, permissões e histórico
- 100 GB de armazenamento incluídos

**Busca Inteligente (Document Intelligence)**:

- Taxa fixa mensal + cobrança por uso
- OCR automático e extração de datas
- Cobrança por página processada

**Sistema de Workflows e Aprovações**:

- Taxa fixa mensal
- Políticas de aprovação configuráveis
- Aprovações em múltiplos níveis

**Assinaturas Digitais**:

- Taxa fixa mensal
- Assinaturas com certificados digitais ICP-Brasil
- Múltiplos signatários e posicionamento customizado
- Rastreabilidade completa e validade jurídica

### Cobrança por Uso

**Storage Overage**:

- 100 GB incluídos gratuitamente
- Cobrança adicional em tiers graduados:
  - 101-500 GB: R$ 0,10/GB
  - 501-2000 GB: R$ 0,08/GB
  - 2001+ GB: R$ 0,05/GB

**Busca Inteligente (OCR)**:

- Cobrança por página processada
- Aplicável a documentos com OCR ativado
- Rastreamento transparente de uso
- Reportado automaticamente ao Stripe

### Trial Period

- Experimente o sistema sem custo
- Ative pagamento quando decidir continuar
- Trial respeita o tempo restante ao ativar

### Flexibilidade

- Adicione ou remova produtos a qualquer momento
- Cancele ao fim do período pago
- Sem taxas de cancelamento

## Tecnologias e Integrações

- **Stripe**: Processamento de pagamentos seguro e confiável
- **Armazenamento em Nuvem**: AWS S3 para arquivos
- **API RESTful**: Integração fácil com outros sistemas
- **Webhooks**: Sincronização automática de eventos

## Público-Alvo

### Empresas de Pequeno e Médio Porte

Que precisam organizar documentos e gerenciar equipes sem investimento inicial alto.

### Empresas em Crescimento

Que começam simples mas precisam escalar rapidamente sem trocar de sistema.

### Empresas com Requisitos de Compliance

Que precisam rastreabilidade, controle de acesso e auditoria.

### Organizações com Múltiplos Departamentos

Que precisam compartilhar informações de forma controlada entre áreas.

## Casos de Uso Comuns

### Escritórios de Advocacia

- Organização de processos por cliente
- Controle de acesso a documentos sensíveis
- Versionamento de contratos e petições
- Compartilhamento seguro com clientes
- Discussão de cláusulas e alterações diretamente no documento com threads de comentários

### Empresas de Consultoria

- Gestão de documentos por projeto
- Colaboração entre equipes com comentários contextualizados
- Controle de entregas e versões
- Acesso controlado para clientes
- Menções para envolver especialistas específicos em discussões

### Departamentos de RH

- Gestão de documentos de funcionários
- Controle de acesso a dados sensíveis
- Histórico de alterações
- Compliance com LGPD

### Equipes de Vendas

- Propostas e contratos organizados
- Compartilhamento com departamento financeiro
- Histórico de negociações
- Acesso móvel a documentos
- Discussão contextualizada sobre propostas com comentários e menções

### Escritórios Contábeis

- Digitalize notas fiscais e extraia informações automaticamente
- Busque por valores, CNPJs ou datas dentro de milhares de documentos escaneados
- Organize documentação de clientes com busca por conteúdo
- Encontre rapidamente qualquer informação fiscal ou tributária
- Compliance com requisitos de digitalização e armazenamento

## Próximos Desenvolvimentos

O sistema está em constante evolução. Futuras funcionalidades planejadas incluem:

- **Integrações**: Conecte com ferramentas que sua empresa já usa
- **Mobile Apps**: Acesso completo via aplicativos nativos
- **BI e Analytics**: Relatórios e dashboards customizáveis
- **API Pública**: Integre com sistemas próprios
- **Lembretes Avançados**: Configuração de lembretes recorrentes e integrações com calendários
- **Sistema de Comentários Aprimorado**:
  - ✅ Comentários e threads de discussão
  - ✅ Menções (@) com autocomplete
  - ✅ Sistema de resolução de comentários
  - ✅ Editor rico com Markdown
  - Anotações inline em PDF (marcar trechos específicos)
  - Notificações por email quando mencionado
  - Indicador de comentários não lidos
  - Histórico de edições para auditoria
  - Comentários de usuários externos (guests)
- **Busca Inteligente Aprimorada**:
  - ✅ Extração automática de datas importantes com sugestão inteligente
  - Extração automática de valores monetários, CNPJs e outros dados estruturados
  - OCR avançado para PDFs escaneados com conversão para imagem
  - Suporte a mais idiomas além do português
  - Busca semântica com IA
  - Classificação automática de documentos por tipo
- **Assinaturas Digitais Aprimoradas**:
  - ✅ Assinatura eletrônica com certificados digitais
  - Assinatura com reconhecimento facial (biometria)
  - Integração com Gov.br para e-CPF/e-CNPJ cloud
  - Assinatura em lote (múltiplos documentos)
  - Templates de documentos com campos de assinatura pré-definidos

## Começando

Para começar a usar o sistema:

1. **Crie sua Conta**: Registro simples com email
2. **Crie sua Organização**: Configure o nome e informações básicas
3. **Convide sua Equipe**: Adicione membros e defina permissões
4. **Configure Departamentos**: Organize sua estrutura
5. **Inicie o Trial**: Experimente todas as funcionalidades
6. **Faça Upload de Documentos**: Comece a organizar seus arquivos
7. **Ative sua Assinatura**: Quando estiver pronto, adicione método de pagamento

## Suporte

- Documentação completa disponível
- Suporte por email
- Base de conhecimento atualizada
- Guias de início rápido

---

**Desenvolvido para empresas que valorizam organização, segurança e flexibilidade.**
