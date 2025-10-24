# Notas Importantes para Implementação da Lixeira

## Padrões do Sistema a Seguir

### 1. Controle de Transações

**Padrão**: Verificar se transaction foi passada, se não, criar uma nova e chamar recursivamente

**Exemplo** (baseado em `change-password.useCase.ts`):

```typescript
public async execute(
  params: Params,
  transaction?: Transaction,
): Promise<Response> {
  // Se não há transaction, cria uma nova e chama recursivamente
  if (!transaction) {
    return this.sequelize.transaction(async (transaction) => {
      return this.execute(params, transaction);
    });
  }

  // Resto da lógica usando a transaction
  const document = await this.documentModel.findOne({
    where: { id: params.documentId },
    transaction, // SEMPRE passar transaction
  });

  await document.update({ deletedAt: new Date() }, { transaction });

  return { success: true };
}
```

**Aplicar em**:

- `DeleteDocumentUseCase`
- `DeleteFolderUseCase`
- `DeleteVersionUseCase`
- `RestoreItemUseCase`
- `PermanentDeleteUseCase`

### 2. Controllers - Uma Rota por Controller

**Padrão**: Cada controller tem APENAS UMA rota

**Estrutura de Arquivos**:

```
controllers/trash/
├── list-trash.controller.ts
├── restore-item.controller.ts
├── permanent-delete.controller.ts
└── empty-trash.controller.ts
```

**Exemplo - ListTrashController**:

```typescript
@ApiTags("Organizations - Documents - Trash")
@ApiBearerAuth()
@Controller("organizations/:orgId/trash")
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class ListTrashController {
  constructor(private readonly listTrashUseCase: ListTrashUseCase) {}

  @Get()
  @RequireOrgPermission("documents.view")
  @ApiOperation({ summary: "Listar itens na lixeira" })
  async handle(
    @Param("orgId") organizationId: string,
    @Query("page") page?: number,
    @Query("limit") limit?: number,
    @Query("type") type?: "document" | "folder" | "version" | "all"
  ) {
    return this.listTrashUseCase.execute({ organizationId, page, limit, type });
  }
}
```

**Exemplo - RestoreItemController**:

```typescript
@ApiTags("Organizations - Documents - Trash")
@ApiBearerAuth()
@Controller("organizations/:orgId/trash/:itemType/:itemId")
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class RestoreItemController {
  constructor(private readonly restoreItemUseCase: RestoreItemUseCase) {}

  @Post("restore")
  @RequireOrgPermission("documents.edit")
  @ApiOperation({ summary: "Restaurar item da lixeira" })
  async handle(
    @Param("orgId") organizationId: string,
    @Param("itemType") itemType: "document" | "folder" | "version",
    @Param("itemId") itemId: string
  ) {
    return this.restoreItemUseCase.execute({
      itemId,
      itemType,
      organizationId,
    });
  }
}
```

**Exemplo - PermanentDeleteController**:

```typescript
@ApiTags("Organizations - Documents - Trash")
@ApiBearerAuth()
@Controller("organizations/:orgId/trash/:itemType")
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class PermanentDeleteController {
  constructor(
    private readonly permanentDeleteUseCase: PermanentDeleteUseCase
  ) {}

  @Delete(":itemId")
  @RequireOrgPermission("documents.delete")
  @ApiOperation({ summary: "Deletar permanentemente item da lixeira" })
  async handle(
    @Param("orgId") organizationId: string,
    @Param("itemType") itemType: "document" | "folder" | "version",
    @Param("itemId") itemId: string
  ) {
    return this.permanentDeleteUseCase.execute({
      itemId,
      itemType,
      organizationId,
    });
  }
}
```

**Exemplo - EmptyTrashController**:

```typescript
@ApiTags("Organizations - Documents - Trash")
@ApiBearerAuth()
@Controller("organizations/:orgId/trash")
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class EmptyTrashController {
  constructor(private readonly emptyTrashUseCase: EmptyTrashUseCase) {}

  @Delete()
  @RequireOrgPermission("documents.delete")
  @ApiOperation({ summary: "Esvaziar lixeira" })
  async handle(@Param("orgId") organizationId: string) {
    return this.emptyTrashUseCase.execute({ organizationId });
  }
}
```

### 3. Rotas Finais

Com o padrão de um controller por rota:

- `GET /organizations/:orgId/trash` - Listar itens na lixeira
- `POST /organizations/:orgId/trash/:itemType/:itemId/restore` - Restaurar item
- `DELETE /organizations/:orgId/trash/:itemType/:itemId` - Deletar permanentemente
- `DELETE /organizations/:orgId/trash` - Esvaziar lixeira

## Checklist de Implementação

### Backend

- [ ] **Migration**
  - [ ] Adicionar campos `deleted_at` e `deleted_by_*_id` aos 3 modelos
  - [ ] Criar índices para performance

- [ ] **Models**
  - [ ] Atualizar Document model com soft delete
  - [ ] Atualizar DocumentFolder model com soft delete
  - [ ] Atualizar DocumentVersion model com soft delete
  - [ ] Adicionar DefaultScope e Scopes (withDeleted, onlyDeleted)

- [ ] **Use Cases - Modificar Existentes**
  - [ ] DeleteDocumentUseCase → soft delete + transaction pattern
  - [ ] DeleteFolderUseCase → soft delete recursivo + transaction pattern
  - [ ] DeleteVersionUseCase → soft delete + transaction pattern

- [ ] **Use Cases - Criar Novos**
  - [ ] ListTrashUseCase (incluindo versões)
  - [ ] RestoreItemUseCase (document/folder/version) + transaction pattern
  - [ ] PermanentDeleteUseCase (hard delete) + transaction pattern
  - [ ] EmptyTrashUseCase + transaction pattern

- [ ] **Controllers** (um arquivo por rota)
  - [ ] ListTrashController
  - [ ] RestoreItemController
  - [ ] PermanentDeleteController
  - [ ] EmptyTrashController

- [ ] **Scheduled Task**
  - [ ] CleanupTrashTask (cron diário às 2 AM)

- [ ] **Module**
  - [ ] Registrar todos controllers no DocumentsModule
  - [ ] Registrar scheduled task

- [ ] **Tests**
  - [ ] Unit tests para cada use case
  - [ ] Integration tests para controllers
  - [ ] Test scheduled task

### Frontend

- [ ] **Hooks**
  - [ ] useTrashQuery
  - [ ] useRestoreItemMutation
  - [ ] usePermanentDeleteMutation
  - [ ] useEmptyTrashMutation

- [ ] **Components**
  - [ ] TrashList (responsive com container queries)
  - [ ] EmptyTrashDialog
  - [ ] RestoreItemDialog (opcional)
  - [ ] PermanentDeleteDialog

- [ ] **Pages**
  - [ ] TrashPage (`/dashboard/:orgId/trash`)

- [ ] **Navigation**
  - [ ] Adicionar link "Lixeira" no AppSidebar

- [ ] **Tests**
  - [ ] Component tests
  - [ ] E2E tests

## Considerações Importantes

### Transações

- **SEMPRE** usar o padrão de transaction recursiva
- **SEMPRE** passar transaction para todas as queries do Sequelize
- Isso garante atomicidade e rollback em caso de erro

### Soft Delete em Cascata

Quando um documento é deletado:

1. Document.deletedAt = now
2. Todas as versões desse documento também recebem deletedAt = now
3. Isso torna as versões inacessíveis mesmo que não apareçam na lixeira

Quando uma pasta é deletada:

1. Folder.deletedAt = now
2. Recursivamente, todas subpastas recebem deletedAt = now
3. Todos documentos nas pastas recebem deletedAt = now
4. Todas versões dos documentos recebem deletedAt = now

### Restauração

Quando um documento é restaurado:

1. Document.deletedAt = null
2. **TODAS** as versões são restauradas (deletedAt = null)

Quando uma pasta é restaurada:

1. Folder.deletedAt = null
2. Recursivamente, todas subpastas são restauradas
3. Todos documentos são restaurados
4. Todas versões dos documentos são restauradas

Quando uma versão é restaurada:

1. Validar que documento pai não está deletado
2. Version.deletedAt = null

### Performance

- Índices em `deleted_at` são críticos
- Paginação na lista de lixeira
- Scheduled task deve processar em batches se houver muitos itens

### Storage

- Arquivos no S3/MinIO **NÃO** são deletados no soft delete
- Arquivos só são deletados no permanent delete
- Considerar no cálculo de storage usage e cobrança
