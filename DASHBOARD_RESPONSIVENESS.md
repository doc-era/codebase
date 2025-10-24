# Dashboard Responsividade - Container Queries

## Resumo das Alterações

Implementação de responsividade na tela de dashboard usando container queries para melhor adaptação ao sidebar colapsável.

## Arquivos Modificados

### 1. Dashboard Page (`apps/web/src/app/dashboard/[orgId]/page.tsx`)

**Alterações:**

- Adicionado `@container` ao wrapper principal
- Grid de estatísticas: `md:grid-cols-2 lg:grid-cols-4` → `@[600px]:grid-cols-2 @[900px]:grid-cols-4`
- Grid de duas colunas: `lg:grid-cols-2` → `@[900px]:grid-cols-2`

**Código:**

```tsx
<div className="space-y-6 @container">
  {/* Header com Quick Actions */}
  <DashboardHeader overdueCount={overdueCount} />

  {/* Grid de Estatísticas (4 cards) */}
  <div className="grid gap-4 @[600px]:grid-cols-2 @[900px]:grid-cols-4">
    {/* ... */}
  </div>

  {/* Grid 2 colunas */}
  <div className="grid gap-4 @[900px]:grid-cols-2">{/* ... */}</div>
</div>
```

### 2. Dashboard Header (`apps/web/src/components/dashboard/DashboardHeader.tsx`)

**Alterações:**

- Header responsivo com empilhamento vertical em mobile
- Badge com texto adaptativo baseado no espaço disponível
- Botões com dropdown em mobile, botões individuais em desktop
- Título responsivo com tamanhos adaptativos

**Código:**

```tsx
<div className="flex flex-col @[600px]:flex-row @[600px]:items-center @[600px]:justify-between gap-4">
  <div className="flex-1 min-w-0">
    <h1 className="text-2xl @[600px]:text-3xl font-bold tracking-tight flex flex-col @[500px]:flex-row @[500px]:items-center gap-2 @[500px]:gap-3">
      Dashboard
      {overdueCount > 0 && (
        <Badge variant="destructive" className="flex items-center gap-1 w-fit">
          <AlertCircle className="h-3 w-3" />
          <span className="hidden @[400px]:inline">
            {overdueCount}{" "}
            {overdueCount === 1 ? "data vencida" : "datas vencidas"}
          </span>
          <span className="@[400px]:hidden">{overdueCount}</span>
        </Badge>
      )}
    </h1>
    <p className="text-sm text-muted-foreground">
      Visão geral do sistema de documentos
    </p>
  </div>

  {/* Botões responsivos */}
  <div className="flex flex-wrap gap-2">
    {/* Desktop: Ambos os botões visíveis */}
    <div className="hidden @[700px]:flex gap-2">
      <Button variant="outline" onClick={() => setCreateFolderOpen(true)}>
        <FolderPlus className="mr-2 h-4 w-4" />
        Nova Pasta
      </Button>
      <Button onClick={() => setCreateDocumentOpen(true)}>
        <FilePlus className="mr-2 h-4 w-4" />
        Novo Documento
      </Button>
    </div>

    {/* Mobile: Dropdown */}
    <div className="@[700px]:hidden w-full @[400px]:w-auto">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button className="w-full">
            <Plus className="mr-2 h-4 w-4" />
            Novo
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuItem onClick={() => setCreateFolderOpen(true)}>
            <FolderPlus className="mr-2 h-4 w-4" />
            Nova Pasta
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setCreateDocumentOpen(true)}>
            <FilePlus className="mr-2 h-4 w-4" />
            Novo Documento
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  </div>
</div>
```

## Breakpoints Container Queries

### Breakpoints Implementados

- `@[400px]`: Transição básica (badge texto completo)
- `@[500px]`: Transição para título + badge horizontal
- `@[600px]`: Transição para header horizontal e 2 colunas no grid
- `@[700px]`: Transição para botões individuais
- `@[900px]`: Transição para 4 colunas no grid e 2 colunas no layout

### Comportamento por Tamanho

#### Mobile Muito Pequeno (< 400px)

- Header empilhado verticalmente
- Badge mostra apenas número
- Dropdown com botão "Novo"
- Grid de estatísticas: 1 coluna
- Layout: 1 coluna

#### Mobile Pequeno (400px - 500px)

- Header empilhado verticalmente
- Badge mostra texto completo
- Dropdown com botão "Novo"
- Grid de estatísticas: 1 coluna
- Layout: 1 coluna

#### Mobile Médio (500px - 600px)

- Header empilhado verticalmente
- Título + badge horizontal
- Badge mostra texto completo
- Dropdown com botão "Novo"
- Grid de estatísticas: 1 coluna
- Layout: 1 coluna

#### Mobile Grande (600px - 700px)

- Header horizontal
- Título + badge horizontal
- Badge mostra texto completo
- Dropdown com botão "Novo"
- Grid de estatísticas: 2 colunas
- Layout: 1 coluna

#### Tablet (700px - 900px)

- Header horizontal
- Título + badge horizontal
- Badge mostra texto completo
- Botões individuais visíveis
- Grid de estatísticas: 2 colunas
- Layout: 1 coluna

#### Desktop (900px+)

- Header horizontal
- Título + badge horizontal
- Badge mostra texto completo
- Botões individuais visíveis
- Grid de estatísticas: 4 colunas
- Layout: 2 colunas

## Benefícios

### 1. **Adaptação ao Sidebar**

- Container queries respondem ao espaço real disponível
- Layout se ajusta automaticamente quando sidebar colapsa/expande
- Breakpoints baseados no contexto real, não no viewport

### 2. **Header Responsivo**

- Empilha verticalmente em mobile para melhor usabilidade
- Badge com texto adaptativo baseado no espaço disponível
- Dropdown em mobile economiza espaço, botões individuais em desktop

### 3. **Grid Inteligente**

- 1 coluna em mobile muito pequeno
- 2 colunas em mobile médio
- 4 colunas em desktop
- Transições suaves baseadas no espaço real

### 4. **Consistência**

- Mesmo padrão das outras páginas (departments, documents, settings)
- Design system unificado
- Experiência familiar para o usuário

## Testes Recomendados

### 1. **Responsividade Básica**

- ✅ Header empilha corretamente em mobile
- ✅ Badge mostra texto completo quando há espaço
- ✅ Botões se transformam em dropdown em mobile
- ✅ Grid de estatísticas se adapta ao espaço
- ✅ Grid de duas colunas funciona corretamente

### 2. **Sidebar Colapsável**

- ✅ Sidebar colapsável funciona com container queries
- ✅ Layout se ajusta quando sidebar colapsa/expande
- ✅ Breakpoints respondem ao espaço real

### 3. **Diferentes Tamanhos de Tela**

- ✅ Mobile muito pequeno (< 400px)
- ✅ Mobile pequeno (400px - 500px)
- ✅ Mobile médio (500px - 600px)
- ✅ Mobile grande (600px - 700px)
- ✅ Tablet (700px - 900px)
- ✅ Desktop (900px+)

## Considerações Técnicas

### 1. **Container Queries vs Media Queries**

- Container queries respondem ao espaço real do container
- Melhor para sistemas com sidebar colapsável
- Breakpoints baseados no contexto, não no viewport

### 2. **Performance**

- Container queries são nativamente suportadas pelo Tailwind CSS v4
- Não há overhead de JavaScript
- Renderização otimizada pelo browser

### 3. **Manutenibilidade**

- Código mais limpo e legível
- Breakpoints baseados no contexto real
- Fácil de manter e atualizar

## Próximos Passos

### 1. **Testes Adicionais**

- Testar com diferentes conteúdos
- Testar com sidebar em diferentes estados
- Testar com diferentes resoluções

### 2. **Otimizações**

- Ajustar breakpoints se necessário
- Otimizar para diferentes dispositivos
- Considerar acessibilidade

### 3. **Documentação**

- Atualizar documentação do design system
- Criar guias de uso
- Documentar padrões de responsividade
