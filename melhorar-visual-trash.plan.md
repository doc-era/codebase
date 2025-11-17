# Melhorar Layout da Página de Lixeira

## Objetivo

Aplicar melhorias visuais profissionais na página de lixeira, seguindo o mesmo padrão visual das outras páginas já melhoradas.

## Arquivos a Modificar

### 1. `/apps/web/src/app/dashboard/[orgId]/trash/page.tsx`

- **Header**: Adicionar gradiente sutil, hierarquia tipográfica responsiva e sombras
- **Espaçamento**: Melhorar padding responsivo
- **Botão**: Melhorar visual do botão "Esvaziar Lixeira" com sombras e transições

### 2. `/apps/web/src/components/trash/TrashList.tsx`

- **Filtros**: Melhorar visual do input de busca e select com sombras e transições
- **Loading State**: Adicionar skeletons elaborados para loading
- **Empty State**: Substituir div básico por componente Empty profissional
- **Tabela Desktop**: Melhorar visual com hover states e espaçamento
- **Cards Mobile**: Melhorar visual dos cards mobile com bordas, sombras e hover states
- **Botões**: Adicionar sombras e transições nos botões de paginação e ações
- **Badges**: Melhorar visual dos badges com sombras
- **Dropdown**: Melhorar visual do dropdown de ações

### 3. `/apps/web/src/components/trash/EmptyTrashDialog.tsx`

- **Botão**: Adicionar sombras e transições no botão "Esvaziar Lixeira"

## Componentes a Utilizar

- `Empty` component do shadcn para empty states profissionais
- `Skeleton` com variantes (circular, text, rectangular) para loading states elaborados
- `Card` com `variant="elevated"` para cards mobile (se necessário)
- Gradientes sutis (`bg-gradient-to-br from-card via-card to-muted/20`)
- Transições suaves (`transition-all duration-200/300`)
- Sombras progressivas (`shadow-sm`, `hover:shadow-md`, `hover:shadow-lg`)

## Padrões Visuais a Seguir

- Headers com gradiente de fundo e texto com gradiente
- Tipografia responsiva (text-2xl sm:text-3xl md:text-4xl para h1)
- Espaçamento consistente (p-4 sm:p-6 para cards)
- Hover states com elevação sutil (-translate-y-0.5)
- Cores e contrastes refinados para melhor legibilidade
- Filtros com sombras e transições suaves

### To-dos

- [ ] Melhorar header da página de lixeira com gradiente e hierarquia tipográfica
- [ ] Melhorar botão "Esvaziar Lixeira" com sombras e transições
- [ ] Melhorar filtros (input e select) com sombras e transições
- [ ] Melhorar loading state com skeletons elaborados
- [ ] Substituir empty state básico por componente Empty profissional
- [ ] Melhorar visual da tabela desktop com hover states e espaçamento
- [ ] Melhorar visual dos cards mobile com bordas, sombras e hover states
- [ ] Melhorar botões de paginação com sombras e transições
- [ ] Melhorar badges com sombras
- [ ] Melhorar dropdown de ações com transições
- [ ] Adicionar transições sutis e melhorar feedback visual em todos os elementos

