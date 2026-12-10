# Configuração de Variáveis de Ambiente do Next.js

## Overview

Com o pipeline simplificado, as imagens Docker **não contêm** variáveis `NEXT_PUBLIC_*` em tempo de build. Em vez disso, essas variáveis são passadas em **runtime** através da Task Definition do ECS.

## Como Funciona

### 1. Pipeline do GitHub Actions
- ✅ **Não passa mais** `build-args` para o Next.js
- ✅ Gera imagens **agnósticas** de ambiente
- ✅ Uma única imagem pode ser usada em HML e PRD

### 2. Terraform ECS Task Definition
- ✅ Define variáveis `NEXT_PUBLIC_*` no container
- ✅ Cada ambiente (HML/PRD) tem suas próprias variáveis
- ✅ Next.js lê essas variáveis em runtime

## Configuração no Terraform

### No arquivo `terraform/environments/hml/main.tf`

Localize o módulo `ecs_task_definition` para o **web** e adicione as variáveis de ambiente:

```hcl
module "ecs_task_definition_web" {
  source = "../../modules/ecs-task-definition"

  family         = "${local.name_prefix}-web"
  cpu            = "512"
  memory         = "1024"
  execution_role = module.iam_ecs.execution_role_arn
  task_role      = module.iam_ecs.web_task_role_arn

  container_definitions = jsonencode([
    {
      name  = "web"
      image = "${module.ecr.repository_urls["web"]}:latest"
      
      # ADICIONAR ESTAS VARIÁVEIS:
      environment = [
        {
          name  = "NEXT_PUBLIC_API_URL"
          value = "https://api-hml.docera.com"  # URL da API para HML
        },
        {
          name  = "NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY"
          value = "pk_test_XXXXXXXXXXXXXXXX"  # Chave pública do Stripe para HML
        },
        {
          name  = "NODE_ENV"
          value = "production"
        }
      ]
      
      portMappings = [
        {
          containerPort = 3000
          protocol      = "tcp"
        }
      ]
      
      logConfiguration = {
        logDriver = "awslogs"
        options = {
          "awslogs-group"         = "/ecs/${local.name_prefix}-web"
          "awslogs-region"        = var.aws_region
          "awslogs-stream-prefix" = "ecs"
        }
      }
    }
  ])

  tags = local.common_tags
}
```

## Variáveis por Ambiente

### HML (Homologação)
```hcl
NEXT_PUBLIC_API_URL                    = "https://api-hml.docera.com"
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY     = "pk_test_XXXXXXXXXXXXXXXX"
NEXT_PUBLIC_PORTAL_BASE_DOMAIN         = "portal-hml.docera.com"
```

### PRD (Produção)
```hcl
NEXT_PUBLIC_API_URL                    = "https://api.docera.com"
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY     = "pk_live_XXXXXXXXXXXXXXXX"
NEXT_PUBLIC_PORTAL_BASE_DOMAIN         = "portal.docera.com.br"
```

## Vantagens Dessa Abordagem

### ✅ Benefícios
1. **Imagem Única**: Uma imagem pode ser promovida de HML para PRD
2. **Flexibilidade**: Alterar URLs sem rebuild da imagem
3. **Segurança**: Chaves diferentes por ambiente
4. **Simplicidade**: Pipeline mais limpo e rápido

### ⚠️ Considerações

#### Next.js e Variáveis de Ambiente
O Next.js tradicionalmente requer `NEXT_PUBLIC_*` em **build time** para páginas estáticas. No entanto, quando rodamos em **modo servidor** (`next start`), essas variáveis são lidas em **runtime** do `process.env` e injetadas automaticamente.

**Nossa configuração usa `next start` (modo servidor), então funciona perfeitamente!**

```dockerfile
# No Dockerfile (web-runner stage)
CMD ["../../node_modules/.bin/next", "start"]
```

## Como Atualizar as Variáveis

### 1. Editar o Terraform
```bash
cd terraform/environments/hml
vim main.tf  # Editar as variáveis no módulo ecs_task_definition_web
```

### 2. Aplicar as mudanças
```bash
terraform plan
terraform apply
```

### 3. Atualizar o serviço ECS
```bash
cd ../../../
./scripts/update-services.sh hml
```

O script automaticamente:
- ✅ Busca a versão mais recente da task definition (com as novas variáveis)
- ✅ Atualiza o serviço
- ✅ Aguarda o deployment completar
- ✅ Verifica health checks

## Validação

Após o deployment, você pode verificar se as variáveis estão corretas:

### 1. Via AWS Console
```
ECS → Clusters → docera-hml → Services → docera-hml-web → Tasks → 
(selecione uma task) → Containers → web → Environment variables
```

### 2. Via CLI
```bash
aws ecs describe-task-definition \
  --task-definition docera-hml-web \
  --query 'taskDefinition.containerDefinitions[0].environment'
```

### 3. No navegador
Acesse a aplicação web e inspecione:
```javascript
// No console do navegador
console.log(process.env.NEXT_PUBLIC_API_URL)
```

## Troubleshooting

### Problema: Variáveis aparecem como `undefined` no frontend
**Causa**: Variável não foi definida na task definition  
**Solução**: Verificar se as variáveis estão no `environment` array no Terraform

### Problema: Mudanças nas variáveis não surtem efeito
**Causa**: Serviço ECS ainda usa task definition antiga  
**Solução**: Executar `./scripts/update-services.sh hml` para forçar update

### Problema: Build falha no GitHub Actions
**Causa**: Pipeline esperando build-args que foram removidos  
**Solução**: Já foi corrigido! Pipeline não passa mais build-args

## Referências

- [Next.js Environment Variables](https://nextjs.org/docs/app/building-your-application/configuring/environment-variables)
- [ECS Task Definition - Environment Variables](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/taskdef-envfiles.html)
- [Docker Build Arguments vs Environment Variables](https://docs.docker.com/build/guide/build-args/)

