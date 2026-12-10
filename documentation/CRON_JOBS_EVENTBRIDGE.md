# Cron Jobs com EventBridge + Lambda + RabbitMQ

## Visão Geral

Este documento descreve a arquitetura de cron jobs implementada para resolver o problema de execuções duplicadas em ambientes com múltiplas instâncias ECS.

## Arquitetura

```
EventBridge (cron schedule)
    ↓
Lambda Function
    ↓
HTTP POST (com x-cron-secret header)
    ↓
ALB → ECS API (/scheduled-jobs/*)
    ↓
Publica mensagem no RabbitMQ (exchange: docera.cron)
    ↓
Consumer executa o job em background
```

## Benefícios

- **Sem duplicações**: EventBridge garante execução única por schedule
- **Sem timeouts**: API responde imediatamente, job executa em background via RabbitMQ
- **Retry automático**: RabbitMQ fornece retry nativo em caso de falhas
- **Monitoramento**: CloudWatch Logs para Lambda, RabbitMQ queues para jobs
- **Escalabilidade**: Múltiplas instâncias processam jobs da fila sem duplicação

## Jobs Configurados

### 1. Report Storage (2 AM UTC diariamente)

- **Endpoint**: `POST /scheduled-jobs/report-storage`
- **Queue**: `cron.report-storage`
- **Descrição**: Calcula e reporta uso de armazenamento de todas as organizações

### 2. Send Date Notifications (3 AM UTC diariamente)

- **Endpoint**: `POST /scheduled-jobs/send-date-notifications`
- **Queue**: `cron.date-notifications`
- **Descrição**: Envia notificações de datas importantes de documentos

### 3. Cleanup Trash (2 AM UTC diariamente)

- **Endpoint**: `POST /scheduled-jobs/cleanup-trash`
- **Queue**: `cron.cleanup-trash`
- **Descrição**: Remove permanentemente itens da lixeira após 30 dias

### 4. Send Signature Reminders (4 AM UTC diariamente)

- **Endpoint**: `POST /scheduled-jobs/send-signature-reminders`
- **Queue**: `cron.signature-reminders`
- **Descrição**: Lembra os signatários pendentes (no máximo um lembrete por dia)

### 5. Send Customer Task Reminders (11 AM UTC = 08:00 São Paulo, diariamente)

- **Endpoint**: `POST /scheduled-jobs/send-customer-task-reminders`
- **Queue**: `cron.customer-task-reminders`
- **Descrição**: Tarefas do cliente (portal). Primeiro, cada tarefa recorrente
  em aberto e atrasada (sem próxima tarefa) ganha a próxima da série; a
  atrasada continua em aberto. Depois envia ao cliente (conta do portal ativa,
  portal ligado, organização ativa) um lembrete por e-mail 3 dias antes,
  1 dia antes e no dia do prazo, com "hoje" no fuso de São Paulo. Cada
  lembrete (tarefa, tipo) é enviado uma única vez
  (`customer_task_reminders_sent`, UNIQUE `(customer_task_id, kind)`), então
  rodar de novo no mesmo dia não duplica e-mails; um envio que falha não é
  registrado e o job falha para ser reprocessado.

## Componentes

### 1. EventBridge Rules

- **Localização**: `terraform/modules/eventbridge-cron/`
- **Schedules**: Configurados em formato cron do EventBridge
- **Targets**: Lambda function

### 2. Lambda Function

- **Localização**: `terraform/modules/lambda-cron-invoker/`
- **Runtime**: Node.js 20.x
- **Timeout**: 30 segundos
- **Função**:
  - Lê `CRON_SECRET_KEY` do Secrets Manager (cache de 5 min)
  - Faz POST para API com header `x-cron-secret`
  - Log detalhado no CloudWatch

### 3. API Endpoints

- **Localização**: `apps/api/src/modules/scheduled-jobs/`
- **Controller**: `ScheduledJobsController`
- **Guard**: `CronAuthGuard` (valida x-cron-secret)
- **Publishers**: Publicam mensagens no RabbitMQ
- **Consumers**: Executam os jobs

### 4. RabbitMQ

- **Exchange**: `docera.cron` (tipo: topic)
- **Routing Keys**:
  - `cron.report-storage.trigger`
  - `cron.date-notifications.trigger`
  - `cron.cleanup-trash.trigger`
  - `cron.signature-reminders.trigger`
  - `cron.customer-task-reminders.trigger`

## Segurança

### CRON_SECRET_KEY

- Armazenado no AWS Secrets Manager
- Rotação recomendada a cada 90 dias
- Validado em todas as requisições via `CronAuthGuard`
- Nunca logado ou exposto

### Autenticação

```typescript
Headers: {
  'x-cron-secret': '<CRON_SECRET_KEY from Secrets Manager>'
}
```

## Testes Locais

### 1. Configurar CRON_SECRET_KEY

```bash
# Adicione ao .env local
CRON_SECRET_KEY=your-local-secret-key-for-testing
```

### 2. Testar endpoint diretamente

```bash
curl -X POST http://localhost:3000/api/scheduled-jobs/report-storage \
  -H "x-cron-secret: your-local-secret-key-for-testing" \
  -H "Content-Type: application/json"
```

**Resposta esperada:**

```json
{
  "success": true,
  "job": "report-storage",
  "queued": true
}
```

### 3. Verificar RabbitMQ

- Acesse: http://localhost:15672 (admin/admin123)
- Verifique a fila `cron.report-storage`
- Observe a mensagem sendo consumida

### 4. Verificar logs da API

```bash
# Verifique os logs do consumer
docker logs -f api.docera.local | grep "ReportStorageConsumer"
```

## Monitoramento em Produção

### CloudWatch Logs

#### Lambda Function

```
Log Group: /aws/lambda/docera-hml-cron-invoker
```

**Métricas importantes:**

- Invocations
- Errors
- Duration
- Throttles

#### EventBridge Rules

```
CloudWatch Events → Rules → docera-hml-*
```

**Verificar:**

- Invocation count
- Failed invocations
- Scheduled time vs actual execution time

### RabbitMQ Management

#### Queues para monitorar:

- `cron.report-storage`
- `cron.date-notifications`
- `cron.cleanup-trash`
- `cron.signature-reminders`
- `cron.customer-task-reminders`

**Métricas importantes:**

- Message rate
- Consumer count
- Message backlog
- Unacked messages

#### Acessar RabbitMQ Management:

- **Local**: http://localhost:15672
- **Produção**: Depende da configuração (Amazon MQ ou self-hosted)

### Alarmes Recomendados

```hcl
# CloudWatch Alarm - Lambda Errors
resource "aws_cloudwatch_metric_alarm" "lambda_errors" {
  alarm_name          = "cron-invoker-errors"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = "1"
  metric_name         = "Errors"
  namespace           = "AWS/Lambda"
  period              = "300"
  statistic           = "Sum"
  threshold           = "0"
  alarm_description   = "Lambda cron invoker has errors"

  dimensions = {
    FunctionName = "docera-hml-cron-invoker"
  }
}
```

## Troubleshooting

### Job não executou

**1. Verificar EventBridge Rule**

```bash
aws events list-rules --name-prefix docera-hml
aws events describe-rule --name docera-hml-report-storage
```

**2. Verificar Lambda Logs**

```bash
aws logs tail /aws/lambda/docera-hml-cron-invoker --follow
```

**3. Verificar se API recebeu request**

```bash
# Nos logs do ECS Task
aws logs tail /ecs/docera-hml/api --follow --filter-pattern "scheduled-jobs"
```

**4. Verificar RabbitMQ Queue**

- Acessar Management UI
- Verificar se mensagem foi publicada
- Verificar se consumer está ativo

### Job falhou

**1. Verificar logs do Consumer**

```bash
# Buscar por erros específicos do consumer
aws logs tail /ecs/docera-hml/api --follow --filter-pattern "ReportStorageConsumer"
```

**2. Verificar Dead Letter Queue (se configurada)**

```bash
# Verificar mensagens que falharam após retries
```

**3. Verificar RabbitMQ Management**

- Mensagens "unacked" indicam falhas no processamento
- "Ready" alto indica backlog

### CRON_SECRET_KEY inválido

**Sintoma**: 401 Unauthorized nos logs

**Solução**:

```bash
# Atualizar secret no Secrets Manager
aws secretsmanager update-secret \
  --secret-id docera-hml-api-secrets \
  --secret-string '{"CRON_SECRET_KEY":"new-secret-key",...}'

# Aguardar cache expirar (5 min) ou reiniciar Lambda
aws lambda update-function-configuration \
  --function-name docera-hml-cron-invoker \
  --environment Variables={FORCE_REFRESH=true}
```

## Adicionar Novo Cron Job

### 1. Criar Publisher

```typescript
// apps/api/src/modules/scheduled-jobs/publishers/trigger-new-job.publisher.ts
@Injectable()
export class TriggerNewJobPublisher implements IUseCase<Params, Response> {
  async execute(params: Params): Promise<Response> {
    await this.publishEventMessageUseCase.execute({
      exchange: CRON_EXCHANGE,
      routingKey: "cron.new-job.trigger",
      message: {
        triggeredAt: new Date().toISOString(),
        triggeredBy: params.triggeredBy,
      },
    });
  }
}
```

### 2. Criar Consumer

```typescript
// apps/api/src/modules/scheduled-jobs/consumers/new-job.consumer.ts
@Injectable()
export class NewJobConsumer {
  @RabbitSubscribe({
    exchange: CRON_EXCHANGE,
    routingKey: "cron.new-job.trigger",
    queue: "cron.new-job",
  })
  async handleNewJob(message: { triggeredAt: string; triggeredBy: string }) {
    // Executar job
  }
}
```

### 3. Adicionar endpoint no Controller

```typescript
@Post('new-job')
async triggerNewJob() {
  await this.triggerNewJobPublisher.execute({ triggeredBy: 'eventbridge' });
  return { success: true, job: 'new-job', queued: true };
}
```

### 4. Adicionar ao EventBridge Module

```hcl
# terraform/modules/eventbridge-cron/main.tf
cron_jobs = {
  # ... existing jobs
  new-job = {
    schedule    = "cron(0 4 * * ? *)" # 4 AM UTC
    description = "Trigger new job"
    job_path    = "/scheduled-jobs/new-job"
  }
}
```

### 5. Registrar no Module

```typescript
// apps/api/src/modules/scheduled-jobs/scheduled-jobs.module.ts
providers: [
  // ... existing
  TriggerNewJobPublisher,
  NewJobConsumer,
];
```

## Deploy

### 1. Deploy da API

```bash
# Build e push da imagem
cd apps/api
docker build -t <ecr-url>/docera-api:latest .
docker push <ecr-url>/docera-api:latest

# Atualizar ECS service (via CI/CD ou manual)
```

### 2. Deploy do Terraform

```bash
cd terraform/environments/hml

# Verificar mudanças
terraform plan

# Aplicar (cria Lambda + EventBridge)
terraform apply

# Nota: No primeiro deploy, populate CRON_SECRET_KEY manualmente
```

### 3. Configurar CRON_SECRET_KEY

```bash
# Gerar secret forte
SECRET=$(openssl rand -base64 32)

# Atualizar no Secrets Manager via AWS Console ou CLI
aws secretsmanager put-secret-value \
  --secret-id docera-hml-api-secrets \
  --secret-string "{\"CRON_SECRET_KEY\":\"$SECRET\",...}"
```

### 4. Validar

```bash
# Trigger manual via CLI
aws lambda invoke \
  --function-name docera-hml-cron-invoker \
  --payload '{"jobPath":"/scheduled-jobs/report-storage","jobName":"report-storage"}' \
  response.json

cat response.json
```

## Rollback

Se houver problemas após deploy:

### 1. Desabilitar EventBridge Rules

```bash
aws events disable-rule --name docera-hml-report-storage
aws events disable-rule --name docera-hml-send-date-notifications
aws events disable-rule --name docera-hml-cleanup-trash
```

### 2. Re-ativar @Cron decorators

```typescript
// Descomentar os decorators nos jobs
@Cron(CronExpression.EVERY_DAY_AT_2AM)
async handleDailyStorageReport() {
  // ...
}
```

### 3. Redeploy API

```bash
# Deploy com decorators @Cron ativos
```

### 4. Investigar e corrigir

- Revisar logs
- Testar localmente
- Corrigir issues

### 5. Re-deploy com correções

- Deploy da API corrigida
- Re-habilitar EventBridge rules

## Custos Estimados (AWS HML)

- **Lambda**: ~$0.20/mês (3 invocações/dia, 30s cada)
- **EventBridge**: Gratuito (3 rules)
- **CloudWatch Logs**: ~$0.50/mês (retention de 7 dias)
- **RabbitMQ**: Depende (Amazon MQ ~$40/mês ou self-hosted)

**Total**: ~$1/mês (sem RabbitMQ gerenciado)

## Referências

- [EventBridge Cron Expressions](https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-create-rule-schedule.html)
- [Lambda Best Practices](https://docs.aws.amazon.com/lambda/latest/dg/best-practices.html)
- [RabbitMQ Management](https://www.rabbitmq.com/management.html)
- [NestJS Schedule](https://docs.nestjs.com/techniques/task-scheduling)
