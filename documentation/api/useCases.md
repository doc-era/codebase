# Use Cases - Guia de Implementação

Este documento descreve como implementar Use Cases no backend da aplicação, seguindo os padrões e convenções estabelecidos.

## Índice

- [Filosofia e Arquitetura](#filosofia-e-arquitetura)
- [Estrutura Básica](#estrutura-básica)
- [Naming Conventions](#naming-conventions)
- [Implementação Passo a Passo](#implementação-passo-a-passo)
- [Transaction Handling](#transaction-handling)
- [Error Handling](#error-handling)
- [Event Publishing](#event-publishing)
- [Testing](#testing)
- [Controller Integration](#controller-integration)
- [Best Practices](#best-practices)
- [Exemplos Completos](#exemplos-completos)

---

## Filosofia e Arquitetura

### O que é um Use Case?

Um **Use Case** é uma classe que encapsula uma **única ação de negócio**. Ele representa uma operação que o sistema pode executar, contendo toda a lógica de negócio necessária para completar essa operação.

### Princípios Fundamentais

1. **Single Responsibility**: Cada Use Case faz apenas UMA coisa
2. **Business Logic Isolation**: Toda lógica de negócio fica no Use Case, não no Controller
3. **Testability**: Use Cases devem ser facilmente testáveis
4. **Reusability**: Podem ser reutilizados por outros Use Cases ou Controllers
5. **Transaction Safety**: Gerenciam transações de banco de dados adequadamente

### Quando Criar um Use Case?

✅ **Crie um Use Case quando:**

- Há lógica de negócio para executar
- A operação modifica dados no banco
- A operação precisa de validações complexas
- Precisa publicar eventos
- Precisa ser reutilizada em diferentes contextos

❌ **NÃO crie um Use Case para:**

- Operações extremamente simples de leitura (pode usar direto no controller)
- Lógica puramente de apresentação

---

## Estrutura Básica

### Interface IUseCase

Todos os Use Cases devem implementar a interface `IUseCase`:

```typescript
import { Transaction } from "sequelize";

export interface IUseCase<Params, Result> {
  execute(
    params: Params,
    transaction?: Transaction
  ): PromiseLike<Result> | Promise<Result> | Result;
}
```

### Estrutura do Arquivo

```typescript
import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectModel } from "@nestjs/sequelize";
import { Transaction } from "sequelize";
import { Sequelize } from "sequelize-typescript";
import { IUseCase } from "../../../../../../shared/useCases/use_case.interface";
import ModelName from "../../../../../../database/models/model-name.model";

// 1. Definir tipos de Params e Response
type Params = {
  organizationId: string;
  userId: string;
  // ... outros parâmetros
};

type Response = {
  id: string;
  // ... outros campos da resposta
};

// 2. Classe do Use Case
@Injectable()
export class ActionNameUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(ModelName)
    private readonly modelNameModel: typeof ModelName,
    private readonly sequelize: Sequelize
    // ... outras dependências
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction
  ): Promise<Response> {
    // 3. Transaction wrapper (se necessário)
    if (!transaction) {
      return this.sequelize.transaction(async (transaction) => {
        return this.execute(params, transaction);
      });
    }

    // 4. Lógica de negócio
    // ...

    // 5. Retornar resposta
    return {
      // ...
    };
  }
}
```

---

## Naming Conventions

### Arquivo

- Padrão: `{action-name}.useCase.ts`
- Exemplos:
  - `create-comment.useCase.ts`
  - `update-document.useCase.ts`
  - `list-members.useCase.ts`
  - `check-document-access.useCase.ts`

### Classe

- Padrão: `{ActionName}UseCase`
- Exemplos:
  - `CreateCommentUseCase`
  - `UpdateDocumentUseCase`
  - `ListMembersUseCase`
  - `CheckDocumentAccessUseCase`

### Tipos

- **Params**: `Params` (sempre esse nome)
- **Response**: `Response` (sempre esse nome)

---

## Implementação Passo a Passo

### 1. Definir Tipos

```typescript
type Params = {
  organizationId: string;
  documentId: string;
  content: string;
  userId: string;
  documentVersionId?: string; // Opcional
};

type Response = {
  id: string;
  content: string;
  createdAt: string;
  updatedAt: string;
};
```

**Regras:**

- `Params`: Todos os dados necessários para executar a operação
- `Response`: Dados que serão retornados (geralmente um objeto formatado, não o model direto)
- Use `?` para campos opcionais
- Use `string` para datas (ISO format)

### 2. Injetar Dependências

```typescript
constructor(
  // Models
  @InjectModel(DocumentComment)
  private readonly documentCommentModel: typeof DocumentComment,
  @InjectModel(Document)
  private readonly documentModel: typeof Document,

  // Sequelize (para transações)
  private readonly sequelize: Sequelize,

  // Outros Use Cases
  private readonly checkAccessUseCase: CheckDocumentAccessUseCase,

  // Event Publishers
  private readonly commentCreatedPublisher: CommentCreatedPublisher,
) {}
```

**Regras:**

- Models: Use `@InjectModel` decorator
- Sequelize: Sempre injetar se usar transações
- Use Cases: Injete diretamente (eles são @Injectable)
- Publishers: Injete diretamente (eles são @Injectable)

### 3. Implementar Transaction Wrapper

```typescript
public async execute(
  params: Params,
  transaction?: Transaction,
): Promise<Response> {
  // Se não houver transaction, criar uma
  if (!transaction) {
    return this.sequelize.transaction(async (transaction) => {
      return this.execute(params, transaction);
    });
  }

  // Resto da lógica aqui
}
```

**Quando usar:**

- ✅ Use quando modificar dados (CREATE, UPDATE, DELETE)
- ✅ Use quando chamar outros Use Cases que modificam dados
- ❌ NÃO use para operações apenas de leitura (GET, LIST)

### 4. Validações e Verificações

```typescript
// Validar documento existe
const document = await this.documentModel.findOne({
  where: { id: documentId, organizationId },
  transaction,
});

if (!document) {
  throw new NotFoundException("Documento não encontrado");
}

// Validar acesso do usuário
const accessCheck = await this.checkAccessUseCase.execute(
  { documentId, organizationId, userId },
  transaction
);

if (!accessCheck.hasAccess) {
  throw new ForbiddenException("Você não tem acesso a este documento");
}
```

**Ordem recomendada:**

1. Validar entidades existem
2. Validar permissões de acesso
3. Validar regras de negócio
4. Executar operação

### 5. Executar Operação Principal

```typescript
// Criar
const comment = await this.documentCommentModel.create(
  {
    documentId,
    content,
    authorMemberId: member.id,
    isResolved: false,
  },
  { transaction }
);

// Update
await comment.update({ content, isResolved: true }, { transaction });

// Delete
await comment.destroy({ transaction });
```

**Importante:**

- SEMPRE passe `{ transaction }` nas operações de banco
- Use `await` em todas as operações assíncronas

### 6. Carregar Associações (se necessário)

```typescript
await comment.reload({
  include: [
    {
      model: OrganizationMember,
      as: "author",
      include: [
        {
          model: User,
          as: "user",
          attributes: ["id", "firstName", "lastName", "email"],
        },
      ],
    },
  ],
  transaction,
});
```

### 7. Publicar Eventos (se aplicável)

**IMPORTANTE**: passe a `transaction` ao publisher. O evento é gravado no outbox na
mesma transação e só é publicado depois do commit (ver [Event Publishing](#event-publishing)).

```typescript
// ✅ CORRETO: gravado no outbox junto com o comentário
await this.commentCreatedPublisher.execute(
  {
    organizationId,
    documentId: comment.documentId,
    commentId: comment.id,
    authorMemberId: comment.authorMemberId,
    mentions: comment.mentions,
  },
  transaction,
);

// ❌ ERRADO: sem transaction o evento sai na hora, mesmo que a transação
// seja revertida depois
await this.commentCreatedPublisher.execute({ ... });

// ❌ ERRADO: afterCommit perde o evento se o publish falhar depois do commit
transaction.afterCommit(() => this.commentCreatedPublisher.execute({ ... }));
```

**Por quê?**

- Se a transação for revertida, o evento não existe
- Se o broker falhar depois do commit, o relay do outbox publica depois
- Evita notificações/ações baseadas em dados que não existem

### 8. Formatar e Retornar Resposta

```typescript
return {
  id: comment.id,
  documentId: comment.documentId,
  content: comment.content,
  isResolved: comment.isResolved,
  author: {
    id: comment.author.id,
    name: `${comment.author.user.firstName} ${comment.author.user.lastName}`,
    email: comment.author.user.email,
  },
  createdAt: comment.createdAt.toISOString(),
  updatedAt: comment.updatedAt.toISOString(),
};
```

**Regras:**

- Converta datas para ISO string
- Formate objetos aninhados de forma clara
- Não retorne o model Sequelize diretamente

---

## Transaction Handling

### Padrão de Transaction Wrapper

```typescript
public async execute(
  params: Params,
  transaction?: Transaction,
): Promise<Response> {
  if (!transaction) {
    return this.sequelize.transaction(async (transaction) => {
      return this.execute(params, transaction);
    });
  }

  // Lógica aqui
}
```

### Quando Usar Transações

✅ **Use transações quando:**

- Criar, atualizar ou deletar dados
- Fazer múltiplas operações que devem ser atômicas
- Chamar outros Use Cases que modificam dados

❌ **NÃO use transações para:**

- Operações apenas de leitura
- Operações que não modificam o banco de dados

### Chamando Outros Use Cases

```typescript
// ✅ CORRETO: Passar a transaction
const result = await this.otherUseCase.execute(params, transaction);

// ❌ ERRADO: Não passar a transaction
const result = await this.otherUseCase.execute(params);
```

---

## Error Handling

### Exceções Padrão do NestJS

```typescript
import {
  BadRequestException,
  NotFoundException,
  ForbiddenException,
  UnauthorizedException,
  ConflictException,
} from "@nestjs/common";
```

### Quando Usar Cada Exceção

| Exceção                 | Quando Usar                                   | HTTP Status |
| ----------------------- | --------------------------------------------- | ----------- |
| `NotFoundException`     | Entidade não encontrada                       | 404         |
| `ForbiddenException`    | Usuário não tem permissão                     | 403         |
| `BadRequestException`   | Dados inválidos ou regra de negócio violada   | 400         |
| `UnauthorizedException` | Usuário não autenticado                       | 401         |
| `ConflictException`     | Conflito com estado existente (ex: duplicado) | 409         |

### Texto para o usuário: `AppException`

Texto visível ao usuário vem dos catálogos de `@doc-era/i18n`. Em código novo,
lance `AppException` com uma chave de catálogo (o `AllExceptionsFilter` traduz
pelo `Accept-Language` e responde `code` + `message`):

```typescript
import { HttpStatus } from "@nestjs/common";
import { AppException } from "src/shared/i18n/app.exception";

throw new AppException(HttpStatus.NOT_FOUND, "errors.<area>.<nome>");
```

As exceções do Nest com texto literal abaixo seguem funcionando (sem `code`),
mas são o padrão legado: migre-as quando a área for internacionalizada. Veja
`documentation/i18n.md`.

### Exemplos (legado, texto literal)

```typescript
// Not Found
if (!document) {
  throw new NotFoundException("Documento não encontrado");
}

// Forbidden
if (!accessCheck.hasAccess) {
  throw new ForbiddenException("Você não tem acesso a este documento");
}

// Bad Request
if (comment.isResolved && !canUnresolve) {
  throw new BadRequestException("Comentário já está resolvido");
}

// Conflict
if (existingMember) {
  throw new ConflictException("Usuário já é membro desta organização");
}
```

---

## Event Publishing

Os eventos passam por um **transactional outbox** (`outbox_events`): o publisher grava
uma linha na **mesma transação** da mudança de negócio. Depois do commit, a linha é
publicada no RabbitMQ na hora; se isso falhar (broker fora, processo morto), o relay
(`OutboxRelayService`, roda em todas as tasks da API) publica depois, com backoff.
Rollback ⇒ nenhuma linha ⇒ nenhum evento. Commit ⇒ o evento sai pelo menos uma vez.

### Padrão de Event Publisher

```typescript
// apps/api/src/modules/.../events/commentCreated.publisher.ts
import { Injectable } from '@nestjs/common';
import { Transaction } from 'sequelize';
import { DOCUMENT_EXCHANGE } from '../../../../events/exchanges';
import { PublishEventMessageUseCase } from '../../../../events/useCases/publish.useCase';

@Injectable()
export class CommentCreatedPublisher {
  constructor(
    private readonly publishEventMessageUseCase: PublishEventMessageUseCase<CommentCreatedPublisherParams>,
  ) {}

  public async execute(
    params: CommentCreatedPublisherParams,
    transaction?: Transaction,
  ): Promise<void> {
    await this.publishEventMessageUseCase.execute(
      { exchange: DOCUMENT_EXCHANGE, routingKey: 'comment.created', message: params },
      transaction,
    );
  }
}
```

### Usar no Use Case

```typescript
public async execute(params: Params, transaction?: Transaction) {
  // ... criar comentário (com { transaction })

  // ✅ CORRETO: passa a transaction; o evento só sai se ela fizer commit
  await this.commentCreatedPublisher.execute({ ... }, transaction);

  return result;
}
```

### ⚠️ Regras

- **Sempre passe a `transaction`** ao publisher dentro de um use case que altera dados.
  Não use mais `transaction.afterCommit(() => publisher.execute(...))`: se o publish
  falhar depois do commit, o evento se perde.
- Sem transaction (gatilhos de cron, fan-out dentro de um consumer), a linha é gravada
  sozinha e publicada na hora; a chamada não falha se o broker estiver fora.
- **Consumers precisam ser idempotentes**: a entrega é *at-least-once* (um relay pode
  republicar se o processo morrer entre a confirmação do broker e o `published_at`).
  O id da linha do outbox vai como `messageId` da mensagem AMQP.
- A ordem entre eventos diferentes não é garantida (filas diferentes). Não dependa dela;
  o consumer deve ler o estado atual do banco.

### Quando Publicar Eventos

✅ **Publique eventos para:**

- Notificações (email, push)
- Integração com outros sistemas
- Audit logs
- Webhooks externos
- Actions assíncronas

---

## Testing

### Estrutura do Teste

```typescript
import { Test, TestingModule } from "@nestjs/testing";
import { AppModule } from "../../../../../../app.module";
import { CreateCommentUseCase } from "./create-comment.useCase";
import { Sequelize } from "sequelize-typescript";
import DocumentComment from "../../../../../../database/models/document-comment.model";
import { createOrganization } from "../../../../../../../tests/factories/organization.factory";
import { createUser } from "../../../../../../../tests/factories/user.factory";
import { generateUniqueEmail } from "../../../../../../../tests/helpers/email";
import { NotFoundException } from "@nestjs/common";

describe("CreateCommentUseCase", () => {
  let module: TestingModule;
  let useCase: CreateCommentUseCase;
  let sequelize: Sequelize;
  let commentModel: typeof DocumentComment;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    useCase = module.get<CreateCommentUseCase>(CreateCommentUseCase);
    sequelize = module.get<Sequelize>(Sequelize);
    commentModel = sequelize.models.DocumentComment as typeof DocumentComment;
  });

  afterAll(async () => {
    await module.close();
  });

  describe("Success Cases", () => {
    it("should create a comment successfully", async () => {
      // Arrange
      const organization = await createOrganization({
        data: { name: "Test Org" },
      });
      const user = await createUser({
        data: { email: generateUniqueEmail("user") },
      });
      // ... setup

      // Act
      const result = await useCase.execute({
        organizationId: organization.id,
        userId: user.id,
        content: "Test comment",
      });

      // Assert
      expect(result.id).toBeDefined();
      expect(result.content).toBe("Test comment");

      // Verify database state
      const comment = await commentModel.findByPk(result.id);
      expect(comment).toBeDefined();
      expect(comment?.content).toBe("Test comment");
    });
  });

  describe("Failure Cases", () => {
    it("should throw error when document not found", async () => {
      // Arrange
      const organization = await createOrganization();
      const user = await createUser();

      // Act & Assert
      await expect(
        useCase.execute({
          organizationId: organization.id,
          documentId: "non-existent-id",
          userId: user.id,
          content: "Test",
        })
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe("Edge Cases", () => {
    it("should handle transaction rollback on error", async () => {
      // Test transaction behavior
    });
  });
});
```

### Padrões de Teste

#### 1. Não usar Database Mocking

```typescript
// ❌ ERRADO
const mockRepository = {
  findOne: jest.fn(),
  create: jest.fn(),
};

// ✅ CORRETO
const comment = await createDocumentComment({
  data: {
    documentId: document.id,
    content: "Real comment",
  },
});
```

#### 2. Usar Factories

```typescript
// Factories estão em: apps/api/tests/factories/
const organization = await createOrganization({
  data: { name: generateUniqueOrgName() },
});

const user = await createUser({
  data: { email: generateUniqueEmail("user") },
});
```

#### 3. Usar Helpers

```typescript
// Helpers estão em: apps/api/tests/helpers/
import { generateUniqueEmail } from "../../../../../../../tests/helpers/email";
import { generateUniqueOrgName } from "../../../../../../../tests/helpers/organization";
```

#### 4. Organizar em Seções

- **Success Cases**: Testes do caminho feliz
- **Failure Cases**: Testes de erros esperados
- **Edge Cases**: Testes de casos extremos

#### 5. Verificar Retorno E Estado do Banco

```typescript
// Verificar retorno
const result = await useCase.execute(params);
expect(result.id).toBeDefined();
expect(result.content).toBe("Expected content");

// Verificar estado do banco
const comment = await commentModel.findByPk(result.id);
expect(comment).toBeDefined();
expect(comment?.content).toBe("Expected content");
```

#### 6. Testar Transações

```typescript
it("should work with transaction", async () => {
  const transaction = await sequelize.transaction();

  try {
    const result = await useCase.execute(params, transaction);

    expect(result.id).toBeDefined();

    // Verify within transaction
    const comment = await commentModel.findByPk(result.id, { transaction });
    expect(comment).toBeDefined();

    await transaction.commit();
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
});
```

#### 7. Mock de Dependências Externas

```typescript
// Mock Event Publishers
beforeEach(() => {
  jest.spyOn(eventPublisher, "execute").mockResolvedValue();
});

// Mock outros Use Cases quando necessário
jest.spyOn(checkAccessUseCase, "execute").mockResolvedValue({
  hasAccess: true,
  reason: "Access granted",
});
```

---

## Controller Integration

### Controller Básico

```typescript
import {
  Body,
  Controller,
  Param,
  Post,
  UseGuards,
  Request,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { JwtAuthGuard } from "../../../../../users/modules/auth/guards/jwt-auth.guard";
import { OrganizationPermissionsGuard } from "../../../../guards/organization-permissions.guard";
import { RequireOrgPermission } from "../../../../decorators/require-org-permission.decorator";
import { CreateCommentDto } from "../../dto/comments/create-comment.dto";
import { CreateCommentUseCase } from "../../useCases/comments/create-comment.useCase";

@ApiTags("Organizations - Documents - Comments")
@ApiBearerAuth()
@Controller("organizations/:orgId/documents/:documentId/comments")
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class CreateCommentController {
  constructor(private readonly createCommentUseCase: CreateCommentUseCase) {}

  @Post()
  @RequireOrgPermission("comments.create")
  @ApiOperation({
    summary: "Criar um novo comentário em um documento",
    description: "Cria um comentário em um documento.",
  })
  async handle(
    @Param("orgId") organizationId: string,
    @Param("documentId") documentId: string,
    @Body() body: CreateCommentDto,
    @Request() req: any
  ) {
    return this.createCommentUseCase.execute({
      organizationId,
      documentId,
      content: body.content,
      documentVersionId: body.documentVersionId,
      parentCommentId: body.parentCommentId,
      userId: req.user.id, // ← Extrai do token JWT
    });
  }
}
```

### Regras do Controller

1. **Thin Controllers**: Controller deve ser o mais simples possível
2. **Extrair dados**: Pegar dados de `@Param`, `@Body`, `@Query`, `@Request`
3. **Chamar Use Case**: Passar dados formatados para o Use Case
4. **Retornar resultado**: O resultado do Use Case é retornado diretamente
5. **Sem lógica de negócio**: NUNCA coloque lógica de negócio no controller

### Extraindo Dados do Token JWT

```typescript
// O userId vem do token JWT através do JwtAuthGuard
@Request() req: any,

// No Use Case, passar:
userId: req.user.id
```

**O que está disponível em `req.user`:**

- `id`: UUID do usuário
- `email`: Email do usuário
- `firstName`: Primeiro nome
- `lastName`: Sobrenome
- `isActive`: Se está ativo

---

## Best Practices

### ✅ DO

1. **Um Use Case = Uma Ação**

   ```typescript
   // ✅ CORRETO
   CreateCommentUseCase;
   UpdateCommentUseCase;
   DeleteCommentUseCase;
   ```

2. **Validar no início**

   ```typescript
   // Valide tudo antes de modificar dados
   if (!document) throw new NotFoundException();
   if (!hasAccess) throw new ForbiddenException();
   // Agora sim, modifique dados
   ```

3. **Usar transações para writes**

   ```typescript
   if (!transaction) {
     return this.sequelize.transaction(async (t) => {
       return this.execute(params, t);
     });
   }
   ```

4. **Passar transaction para outros Use Cases**

   ```typescript
   await this.otherUseCase.execute(params, transaction);
   ```

5. **Publicar eventos pelo outbox, com a transaction**

   ```typescript
   await this.eventPublisher.execute(eventData, transaction);
   ```

6. **Formatar resposta**
   ```typescript
   return {
     id: entity.id,
     name: entity.name,
     createdAt: entity.createdAt.toISOString(),
   };
   ```

### ❌ DON'T

1. **Não retornar models Sequelize diretamente**

   ```typescript
   // ❌ ERRADO
   return comment;

   // ✅ CORRETO
   return {
     id: comment.id,
     content: comment.content,
   };
   ```

2. **Não fazer múltiplas ações em um Use Case**

   ```typescript
   // ❌ ERRADO: CreateAndNotifyCommentUseCase
   // ✅ CORRETO: CreateCommentUseCase + Event Publisher
   ```

3. **Não colocar lógica de negócio no Controller**

   ```typescript
   // ❌ ERRADO
   @Post()
   async handle(@Body() body) {
     if (body.content.length < 10) throw new Error();
     // ...
   }

   // ✅ CORRETO: Validação no Use Case ou DTO
   ```

4. **Não usar database mocking nos testes**

   ```typescript
   // ❌ ERRADO
   jest.mock("./model");

   // ✅ CORRETO: Usar factories e database real
   await createOrganization();
   ```

5. **Não publicar eventos fora da transação**

   ```typescript
   // ❌ ERRADO: publicado mesmo se a transação for revertida
   await this.eventPublisher.execute(data);
   await entity.save({ transaction });

   // ✅ CORRETO
   await entity.save({ transaction });
   await this.eventPublisher.execute(data, transaction);
   ```

---

## Exemplos Completos

### Exemplo 1: Create Use Case

```typescript
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from "@nestjs/common";
import { InjectModel } from "@nestjs/sequelize";
import { Transaction } from "sequelize";
import { Sequelize } from "sequelize-typescript";
import { IUseCase } from "../../../../../../shared/useCases/use_case.interface";
import DocumentComment from "../../../../../../database/models/document-comment.model";
import OrganizationMember from "../../../../../../database/models/organization-member.model";
import User from "../../../../../../database/models/user.model";
import { CheckDocumentAccessUseCase } from "../check-document-access.useCase";
import { CommentCreatedPublisher } from "../../events/commentCreated.publisher";

type Params = {
  organizationId: string;
  documentId: string;
  content: string;
  userId: string;
};

type Response = {
  id: string;
  content: string;
  author: {
    id: string;
    name: string;
  };
  createdAt: string;
};

@Injectable()
export class CreateCommentUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(DocumentComment)
    private readonly documentCommentModel: typeof DocumentComment,
    @InjectModel(OrganizationMember)
    private readonly organizationMemberModel: typeof OrganizationMember,
    private readonly checkDocumentAccessUseCase: CheckDocumentAccessUseCase,
    private readonly commentCreatedPublisher: CommentCreatedPublisher,
    private readonly sequelize: Sequelize
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction
  ): Promise<Response> {
    if (!transaction) {
      return this.sequelize.transaction(async (transaction) => {
        return this.execute(params, transaction);
      });
    }

    const { organizationId, documentId, content, userId } = params;

    // 1. Validar acesso
    const accessCheck = await this.checkDocumentAccessUseCase.execute(
      { documentId, organizationId, userId },
      transaction
    );

    if (!accessCheck.hasAccess) {
      throw new ForbiddenException("Sem acesso ao documento");
    }

    // 2. Buscar membro
    const member = await this.organizationMemberModel.findOne({
      where: { organizationId, userId },
      transaction,
    });

    if (!member) {
      throw new NotFoundException("Membro não encontrado");
    }

    // 3. Criar comentário
    const comment = await this.documentCommentModel.create(
      {
        documentId,
        authorMemberId: member.id,
        content,
      },
      { transaction }
    );

    // 4. Recarregar com associações
    await comment.reload({
      include: [
        {
          model: OrganizationMember,
          as: "author",
          include: [{ model: User, as: "user" }],
        },
      ],
      transaction,
    });

    // 5. Publicar evento (outbox, sai depois do commit)
    await this.commentCreatedPublisher.execute(
      { commentId: comment.id, documentId, organizationId },
      transaction,
    );

    // 6. Retornar resposta formatada
    return {
      id: comment.id,
      content: comment.content,
      author: {
        id: comment.author.id,
        name: `${comment.author.user.firstName} ${comment.author.user.lastName}`,
      },
      createdAt: comment.createdAt.toISOString(),
    };
  }
}
```

### Exemplo 2: Update Use Case

```typescript
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from "@nestjs/common";
import { InjectModel } from "@nestjs/sequelize";
import { Transaction } from "sequelize";
import { Sequelize } from "sequelize-typescript";
import { IUseCase } from "../../../../../../shared/useCases/use_case.interface";
import DocumentComment from "../../../../../../database/models/document-comment.model";
import OrganizationMember from "../../../../../../database/models/organization-member.model";

type Params = {
  organizationId: string;
  commentId: string;
  content: string;
  userId: string;
};

type Response = {
  id: string;
  content: string;
  updatedAt: string;
};

@Injectable()
export class UpdateCommentUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(DocumentComment)
    private readonly documentCommentModel: typeof DocumentComment,
    @InjectModel(OrganizationMember)
    private readonly organizationMemberModel: typeof OrganizationMember,
    private readonly sequelize: Sequelize
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction
  ): Promise<Response> {
    if (!transaction) {
      return this.sequelize.transaction(async (transaction) => {
        return this.execute(params, transaction);
      });
    }

    const { organizationId, commentId, content, userId } = params;

    // 1. Buscar membro
    const member = await this.organizationMemberModel.findOne({
      where: { organizationId, userId },
      transaction,
    });

    if (!member) {
      throw new NotFoundException("Membro não encontrado");
    }

    // 2. Buscar comentário
    const comment = await this.documentCommentModel.findByPk(commentId, {
      transaction,
    });

    if (!comment) {
      throw new NotFoundException("Comentário não encontrado");
    }

    // 3. Validar autoria
    if (comment.authorMemberId !== member.id) {
      throw new ForbiddenException("Apenas o autor pode editar");
    }

    // 4. Atualizar
    await comment.update({ content }, { transaction });

    // 5. Retornar
    return {
      id: comment.id,
      content: comment.content,
      updatedAt: comment.updatedAt.toISOString(),
    };
  }
}
```

### Exemplo 3: List Use Case (sem transaction)

```typescript
import { Injectable, ForbiddenException } from "@nestjs/common";
import { InjectModel } from "@nestjs/sequelize";
import { Transaction } from "sequelize";
import { IUseCase } from "../../../../../../shared/useCases/use_case.interface";
import DocumentComment from "../../../../../../database/models/document-comment.model";
import OrganizationMember from "../../../../../../database/models/organization-member.model";
import User from "../../../../../../database/models/user.model";
import { CheckDocumentAccessUseCase } from "../check-document-access.useCase";

type Params = {
  organizationId: string;
  documentId: string;
  userId: string;
  page?: number;
  limit?: number;
};

type Response = {
  comments: Array<{
    id: string;
    content: string;
    author: {
      id: string;
      name: string;
    };
  }>;
  pagination: {
    page: number;
    limit: number;
    total: number;
  };
};

@Injectable()
export class ListCommentsUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(DocumentComment)
    private readonly documentCommentModel: typeof DocumentComment,
    private readonly checkDocumentAccessUseCase: CheckDocumentAccessUseCase
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction
  ): Promise<Response> {
    const { organizationId, documentId, userId, page = 1, limit = 20 } = params;

    // 1. Validar acesso (sem transaction pois é só leitura)
    const accessCheck = await this.checkDocumentAccessUseCase.execute(
      { documentId, organizationId, userId },
      transaction
    );

    if (!accessCheck.hasAccess) {
      throw new ForbiddenException("Sem acesso ao documento");
    }

    // 2. Buscar comentários
    const offset = (page - 1) * limit;

    const { rows: comments, count: total } =
      await this.documentCommentModel.findAndCountAll({
        where: { documentId },
        include: [
          {
            model: OrganizationMember,
            as: "author",
            include: [{ model: User, as: "user" }],
          },
        ],
        order: [["createdAt", "DESC"]],
        limit,
        offset,
        transaction,
      });

    // 3. Formatar resposta
    return {
      comments: comments.map((c) => ({
        id: c.id,
        content: c.content,
        author: {
          id: c.author.id,
          name: `${c.author.user.firstName} ${c.author.user.lastName}`,
        },
      })),
      pagination: {
        page,
        limit,
        total,
      },
    };
  }
}
```

---

## Checklist de Implementação

Ao criar um novo Use Case, verifique:

- [ ] Arquivo nomeado corretamente: `{action-name}.useCase.ts`
- [ ] Classe implementa `IUseCase<Params, Response>`
- [ ] Tipos `Params` e `Response` definidos
- [ ] Classe decorada com `@Injectable()`
- [ ] Transaction wrapper implementado (se modificar dados)
- [ ] Validações no início do método
- [ ] Operações de banco usam `{ transaction }`
- [ ] Outros Use Cases recebem a `transaction`
- [ ] Eventos publicados com a `transaction` (outbox), não em `afterCommit` (se aplicável)
- [ ] Resposta formatada (datas em ISO, objetos limpos)
- [ ] Testes criados (`{action-name}.useCase.spec.ts`)
- [ ] Testes organizados (Success / Failure / Edge Cases)
- [ ] Use Case registrado no Module
- [ ] Controller integrado
- [ ] DTO criado (se necessário)

---

## Recursos Adicionais

### Arquivos de Referência

- Interface: `apps/api/src/shared/useCases/use_case.interface.ts`
- Exemplos de Use Cases: `apps/api/src/modules/organizations/modules/documents/useCases/comments/`
- Factories: `apps/api/tests/factories/`
- Helpers: `apps/api/tests/helpers/`

### Patterns Relacionados

- **Event Publishers**: Para notificações assíncronas via RabbitMQ
- **Guards**: Para autenticação e autorização
- **DTOs**: Para validação de entrada
- **Models**: Definição de tabelas Sequelize

---

**Desenvolvido como guia de referência para manutenção e expansão do projeto.**
