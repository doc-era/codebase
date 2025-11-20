# Módulo de Gestão de Clientes

## Visão Geral

O módulo de Gestão de Clientes é um produto separado no sistema Doc Era que permite que organizações gerenciem seus clientes com campos totalmente configuráveis e integração completa com outros módulos do sistema.

## Funcionalidades Principais

### 1. CRUD de Clientes

O módulo oferece operações completas de criação, leitura, atualização e exclusão de clientes:

- **Criar Cliente**: Criação de novos clientes com validação de campos dinâmicos
- **Listar Clientes**: Listagem paginada com filtros e ordenação
- **Buscar Cliente**: Busca por ID específico
- **Atualizar Cliente**: Atualização de dados do cliente incluindo campos dinâmicos
- **Deletar Cliente**: Soft delete de clientes
- **Buscar Clientes**: Busca avançada por nome, email, telefone ou documento

### 2. Campos Dinâmicos Configuráveis

Sistema completo de campos customizados por organização:

- **Criar Campos**: Definição de campos personalizados com tipos específicos
- **Tipos Suportados**: text, number, date, boolean, select, textarea
- **Validação Dinâmica**: Regras de validação customizadas (required, min/max, regex, etc.)
- **Reordenação**: Controle da ordem de exibição dos campos
- **Ativação/Desativação**: Campos podem ser ativados ou desativados sem perder dados

### 3. Integração com Documentos

Vinculação bidirecional entre clientes e documentos:

- **Vincular Documento**: Associar documentos a clientes
- **Desvincular Documento**: Remover associação entre documento e cliente
- **Listar Documentos do Cliente**: Ver todos os documentos vinculados a um cliente
- **Listar Clientes do Documento**: Ver todos os clientes vinculados a um documento

### 4. Estatísticas e Relatórios

- **Estatísticas Gerais**: Total de clientes, ativos, inativos, com/sem documentos
- **Estatísticas por Documento**: Contagem de documentos por cliente

## Estrutura de Dados

### Modelo Customer

Campos base do cliente:

- `id` (UUID)
- `organizationId` (UUID) - Organização proprietária
- `name` (STRING) - Nome do cliente
- `email` (STRING, nullable) - Email único por organização
- `phone` (STRING, nullable) - Telefone
- `document` (STRING, nullable) - CPF/CNPJ único por organização
- `isActive` (BOOLEAN) - Status ativo/inativo
- `metadata` (JSONB) - Campos dinâmicos armazenados aqui
- `createdByMemberId` (UUID) - Membro que criou
- `createdAt`, `updatedAt`, `deletedAt` - Timestamps

### Modelo CustomerField

Definição de campos dinâmicos:

- `id` (UUID)
- `organizationId` (UUID)
- `name` (STRING) - Nome exibido do campo
- `key` (STRING) - Chave única usada no metadata (ex: "birth_date")
- `type` (ENUM) - Tipo do campo (text, number, date, boolean, select, textarea)
- `isRequired` (BOOLEAN) - Se o campo é obrigatório
- `defaultValue` (TEXT, nullable) - Valor padrão
- `options` (JSONB, nullable) - Opções para campos select
- `validationRules` (JSONB, nullable) - Regras de validação customizadas
- `displayOrder` (INTEGER) - Ordem de exibição
- `isActive` (BOOLEAN) - Se o campo está ativo
- `createdByMemberId` (UUID)
- `createdAt`, `updatedAt`, `deletedAt` - Timestamps

### Modelo CustomerDocument

Relacionamento muitos-para-muitos:

- `id` (UUID)
- `customerId` (UUID)
- `documentId` (UUID)
- `linkedByMemberId` (UUID)
- `createdAt` - Data de vinculação

## Campos Dinâmicos

### Tipos de Campos

1. **text**: Campo de texto simples
2. **number**: Campo numérico
3. **date**: Campo de data
4. **boolean**: Campo booleano (true/false)
5. **select**: Campo de seleção com opções pré-definidas
6. **textarea**: Campo de texto multilinha

### Regras de Validação

As regras de validação são armazenadas em JSONB e suportam:

- **required**: Campo obrigatório (controlado por `isRequired`)
- **minLength/maxLength**: Para campos de texto
- **min/max**: Para campos numéricos
- **pattern**: Expressão regular para validação de formato
- **minDate/maxDate**: Para campos de data

### Exemplo de Campo Dinâmico

```json
{
  "name": "Data de Nascimento",
  "key": "birth_date",
  "type": "date",
  "isRequired": true,
  "validationRules": {
    "maxDate": "2005-01-01"
  }
}
```

### Exemplo de Metadata no Cliente

```json
{
  "birth_date": "1990-05-15",
  "children_count": 2,
  "marital_status": "Casado"
}
```

## Eventos Publicados

O módulo publica os seguintes eventos via RabbitMQ:

### customer.created

Publicado quando um cliente é criado.

```typescript
{
  customerId: string;
  organizationId: string;
  createdByUserId: string;
  createdByMemberId: string;
}
```

### customer.updated

Publicado quando um cliente é atualizado.

```typescript
{
  customerId: string;
  organizationId: string;
  updatedByUserId: string;
  updatedByMemberId: string;
}
```

### customer.deleted

Publicado quando um cliente é deletado.

```typescript
{
  customerId: string;
  organizationId: string;
  deletedByUserId: string;
  deletedByMemberId: string;
}
```

### customer.field.created

Publicado quando um campo dinâmico é criado.

```typescript
{
  fieldId: string;
  organizationId: string;
  createdByUserId: string;
  createdByMemberId: string;
}
```

### customer.document.linked

Publicado quando um documento é vinculado a um cliente.

```typescript
{
  customerId: string;
  documentId: string;
  organizationId: string;
  linkedByUserId: string;
  linkedByMemberId: string;
}
```

### customer.document.unlinked

Publicado quando um documento é desvinculado de um cliente.

```typescript
{
  customerId: string;
  documentId: string;
  organizationId: string;
  unlinkedByUserId: string;
  unlinkedByMemberId: string;
}
```

## Permissões

O módulo utiliza as seguintes permissões:

- `customers.create` - Criar clientes
- `customers.read` - Visualizar clientes
- `customers.update` - Atualizar clientes
- `customers.delete` - Deletar clientes
- `customers.manage_fields` - Gerenciar campos dinâmicos
- `customers.link_documents` - Vincular documentos a clientes

## Integração com Produtos

O módulo requer que a organização tenha acesso ao produto `customer-management`. O acesso é verificado automaticamente em todos os endpoints através do `CustomerProductGuard`.

## Integração com Auditoria

Todas as ações são registradas no sistema de auditoria:

- Criação, atualização e exclusão de clientes
- Criação, atualização e exclusão de campos dinâmicos
- Vinculação e desvinculação de documentos

Os logs incluem:

- Usuário e membro que realizou a ação
- Antes e depois dos valores (quando aplicável)
- Metadados adicionais relevantes

## Endpoints da API

### Clientes

- `POST /organizations/:orgId/customers` - Criar cliente
- `GET /organizations/:orgId/customers` - Listar clientes
- `GET /organizations/:orgId/customers/search` - Buscar clientes
- `GET /organizations/:orgId/customers/:customerId` - Obter cliente
- `PUT /organizations/:orgId/customers/:customerId` - Atualizar cliente
- `DELETE /organizations/:orgId/customers/:customerId` - Deletar cliente
- `GET /organizations/:orgId/customers/stats` - Estatísticas gerais
- `GET /organizations/:orgId/customers/stats/documents` - Estatísticas por documento

### Campos Dinâmicos

- `POST /organizations/:orgId/customers/fields` - Criar campo
- `GET /organizations/:orgId/customers/fields` - Listar campos
- `GET /organizations/:orgId/customers/fields/:fieldId` - Obter campo
- `PUT /organizations/:orgId/customers/fields/:fieldId` - Atualizar campo
- `DELETE /organizations/:orgId/customers/fields/:fieldId` - Deletar campo
- `PUT /organizations/:orgId/customers/fields/reorder` - Reordenar campos

### Integração com Documentos

- `POST /organizations/:orgId/customers/:customerId/documents` - Vincular documento
- `DELETE /organizations/:orgId/customers/:customerId/documents/:documentId` - Desvincular documento
- `GET /organizations/:orgId/customers/:customerId/documents` - Listar documentos do cliente
- `GET /organizations/:orgId/documents/:documentId/customers` - Listar clientes do documento

## Validações

### Validações de Cliente

- Email único por organização (se fornecido)
- Documento único por organização (se fornecido)
- Validação de campos dinâmicos obrigatórios
- Validação de tipos e regras de campos dinâmicos

### Validações de Campos Dinâmicos

- Key única por organização
- Key deve seguir padrão: começar com letra minúscula, conter apenas letras minúsculas, números e underscores
- Campos do tipo select devem ter pelo menos uma opção
- Não é possível deletar campo se houver clientes usando valores não-nulos

## Considerações Técnicas

- Soft delete para clientes e campos dinâmicos
- Campos dinâmicos armazenados em JSONB no campo `metadata` do customer
- Validação de campos dinâmicos executada antes de salvar
- Índices otimizados para busca e relacionamentos
- Suporte a transações para operações complexas
- Eventos assíncronos via RabbitMQ

## Exemplos de Uso

### Criar Cliente com Campos Dinâmicos

```json
POST /organizations/{orgId}/customers
{
  "name": "João Silva",
  "email": "joao@example.com",
  "phone": "+5511999999999",
  "document": "12345678900",
  "metadata": {
    "birth_date": "1990-05-15",
    "children_count": 2,
    "marital_status": "Casado"
  }
}
```

### Criar Campo Dinâmico

```json
POST /organizations/{orgId}/customers/fields
{
  "name": "Data de Nascimento",
  "key": "birth_date",
  "type": "date",
  "isRequired": true,
  "validationRules": {
    "maxDate": "2005-01-01"
  },
  "displayOrder": 0
}
```

### Vincular Documento a Cliente

```json
POST /organizations/{orgId}/customers/{customerId}/documents
{
  "documentId": "123e4567-e89b-12d3-a456-426614174000"
}
```
