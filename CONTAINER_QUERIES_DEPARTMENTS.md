# Container Queries na Página de Departamentos

## Por que Container Queries?

Com um sidebar colapsável, o espaço disponível para o conteúdo muda dinamicamente. Container queries são mais apropriadas que media queries porque:

1. **Responsividade baseada no espaço real**: O layout se adapta ao espaço disponível do container, não apenas ao tamanho da tela
2. **Melhor integração com sidebar**: Quando o sidebar colapsa/expande, o conteúdo se ajusta automaticamente
3. **Mais preciso**: Considera o contexto real do layout, não apenas breakpoints genéricos

## Implementação

### Breakpoints Utilizados

- `@[600px]`: Transição para layout horizontal (header, botões, paginação)
- `@[768px]`: Transição entre cards (mobile) e tabela (desktop)

### Arquivos Modificados

#### 1. Página Principal (`page.tsx`)

```tsx
// Antes: Media queries
<div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">

// Depois: Container queries
<div className="flex flex-col @[600px]:flex-row @[600px]:items-center @[600px]:justify-between gap-4">
```

#### 2. Lista de Departamentos (`DepartmentsList.tsx`)

```tsx
// Desktop: Tabela (≥768px de largura do container)
<div className="hidden @[768px]:block">

// Mobile: Cards (<768px de largura do container)
<div className="@[768px]:hidden space-y-3">
```

#### 3. Botão de Criação (`CreateDepartmentDialog.tsx`)

```tsx
// Responsivo baseado no container
<Button className="w-full @[600px]:w-auto">
  <span className="hidden @[600px]:inline">Novo Departamento</span>
  <span className="@[600px]:hidden">Novo</span>
</Button>
```

## Benefícios

### 1. **Adaptação Dinâmica ao Sidebar**

- Quando o sidebar colapsa, o conteúdo automaticamente se ajusta
- Não depende do tamanho da tela, mas do espaço real disponível

### 2. **Melhor UX**

- Layout otimizado para o espaço real do usuário
- Transições suaves entre layouts
- Funciona bem em qualquer tamanho de tela

### 3. **Manutenibilidade**

- Breakpoints baseados no contexto real do layout
- Mais fácil de ajustar quando o sidebar muda
- Código mais semântico e legível

## Comparação: Media Queries vs Container Queries

### Media Queries (Antes)

```css
/* Baseado no tamanho da tela */
@media (min-width: 768px) { ... }
```

**Problemas:**

- Não considera o sidebar colapsável
- Layout pode quebrar quando sidebar expande/colapsa
- Breakpoints genéricos não refletem o espaço real

### Container Queries (Depois)

```css
/* Baseado no espaço do container */
@container (min-width: 768px) { ... }
```

**Vantagens:**

- Responde ao espaço real disponível
- Funciona perfeitamente com sidebar colapsável
- Layout sempre otimizado para o contexto

## Testando a Responsividade

1. **Desktop com sidebar expandido**: Tabela visível
2. **Desktop com sidebar colapsado**: Tabela visível (mais espaço)
3. **Mobile**: Cards visíveis
4. **Tablet**: Depende do espaço real do container

## Próximos Passos

- Aplicar container queries em outras páginas do sistema
- Considerar breakpoints específicos para diferentes tipos de sidebar
- Documentar padrões de container queries para o time
