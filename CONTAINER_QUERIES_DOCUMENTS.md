# Container Queries na Página de Documentos

## Implementação de Responsividade com Container Queries

A página de documentos foi refatorada para usar container queries, proporcionando uma experiência muito melhor em dispositivos móveis e adaptação perfeita ao sidebar colapsável.

## Problemas Resolvidos

### 1. **Header com Múltiplos Botões**

**Antes:** 5 botões lado a lado que não cabiam em telas menores
**Depois:**

- Desktop (≥900px): Todos os botões visíveis
- Mobile/Tablet (<900px): Dropdown com todas as ações

### 2. **Layout de Duas Colunas Fixo**

**Antes:** TreeView (320px) + Details Panel não funcionava em mobile
**Depois:**

- Mobile: Abas para alternar entre "Estrutura" e "Detalhes"
- Desktop: Layout de duas colunas tradicional

### 3. **Altura Fixa Não Responsiva**

**Antes:** `h-[calc(100vh-240px)]` fixo
**Depois:** Altura adaptativa baseada no container

## Implementação Técnica

### 1. Página Principal (`documents/page.tsx`)

#### Header Responsivo

```tsx
<div className="space-y-6 @container">
  <div className="flex flex-col @[600px]:flex-row @[600px]:items-center @[600px]:justify-between gap-4">
    <div>
      <h1 className="text-2xl @[600px]:text-3xl font-bold tracking-tight">
        Documentos
      </h1>
      <p className="text-sm text-muted-foreground">
        Gerencie documentos e pastas da organização
      </p>
    </div>

    {/* Botões responsivos */}
    <div className="flex flex-wrap gap-2">
      {/* Desktop: Todos os botões visíveis */}
      <div className="hidden @[900px]:flex gap-2">
        {/* Botões individuais */}
      </div>

      {/* Mobile/Tablet: Dropdown */}
      <div className="@[900px]:hidden">
        <DropdownMenu>{/* Todas as ações em dropdown */}</DropdownMenu>
      </div>
    </div>
  </div>
</div>
```

#### Layout Responsivo

```tsx
{
  /* Mobile: Tabs */
}
<div className="@[768px]:hidden">
  <Tabs defaultValue="tree">
    <TabsList className="grid w-full grid-cols-2">
      <TabsTrigger value="tree">Estrutura</TabsTrigger>
      <TabsTrigger value="details" disabled={!selectedItem}>
        Detalhes
      </TabsTrigger>
    </TabsList>
    <TabsContent value="tree">
      <DocumentTreeView />
    </TabsContent>
    <TabsContent value="details">
      <DocumentDetailsPanel />
    </TabsContent>
  </Tabs>
</div>;

{
  /* Desktop: Two columns */
}
<div className="hidden @[768px]:flex">
  {/* Layout tradicional de duas colunas */}
</div>;
```

### 2. Document Details Panel (`DocumentDetailsPanel.tsx`)

#### Header Responsivo

```tsx
<div className="flex flex-col @[600px]:flex-row @[600px]:items-start gap-4">
  <div className="flex items-start gap-4 flex-1">{/* Ícone + Título */}</div>
  <div className="flex gap-2 flex-wrap">{/* Botões de ação */}</div>
</div>
```

#### Espaçamento Adaptativo

```tsx
<div className="space-y-4 @[600px]:space-y-6 p-3 @[600px]:p-4">
  {/* Conteúdo com padding responsivo */}
</div>
```

## Breakpoints Container Queries

- `@[600px]`: Transição básica (header, textos, botões)
- `@[768px]`: Transição mobile → tablet (layout de colunas)
- `@[900px]`: Transição tablet → desktop (todos os botões visíveis)

## Benefícios Implementados

### 1. **Adaptação ao Sidebar**

- Layout se ajusta automaticamente quando sidebar colapsa/expande
- Container queries respondem ao espaço real disponível

### 2. **Melhor UX em Mobile**

- Abas permitem navegação fácil entre estrutura e detalhes
- Dropdown organiza todas as ações de forma acessível
- Botões sempre clicáveis, sem overflow

### 3. **Performance**

- Sem JavaScript adicional, apenas CSS
- Transições suaves e responsivas
- Carregamento otimizado

### 4. **Consistência**

- Mesmo padrão da página de departamentos
- Design system unificado
- Experiência familiar para usuários

## Comportamento por Dispositivo

### Mobile (<768px)

- Header empilhado verticalmente
- Abas para alternar entre Tree e Details
- Dropdown com todas as ações
- Padding reduzido para otimizar espaço

### Tablet (768px - 900px)

- Layout de duas colunas
- Header horizontal
- Dropdown ainda ativo para economizar espaço

### Desktop (≥900px)

- Layout completo de duas colunas
- Todos os botões visíveis
- Header otimizado
- Máximo aproveitamento do espaço

## Testes Recomendados

1. **Sidebar Colapsado/Expandido**: Verificar adaptação do layout
2. **Diferentes Tamanhos de Tela**: Testar breakpoints
3. **Navegação Mobile**: Testar abas e dropdown
4. **Performance**: Verificar carregamento e transições
5. **Acessibilidade**: Testar navegação por teclado

## Próximos Passos

- Aplicar padrão em outras páginas do sistema
- Considerar breakpoints específicos para diferentes tipos de sidebar
- Documentar padrões para o time de desenvolvimento
- Implementar testes automatizados para responsividade
