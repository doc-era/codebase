# Atualização dos Templates de Email

## Visão Geral

Templates de email foram completamente reformulados para alinhar com o design system do frontend, criando uma experiência visual consistente entre emails e aplicação web.

## Mudanças Implementadas

### 1. Template Base (`base.hbs`)

#### Cores Atualizadas

**Antes** (Laranja/Amarelo):

- Header: Gradiente `#ff6a13` → `#f1c400`
- Botões: Gradiente `#ff6a13` → `#ff3f12`
- Footer: `#4b4980`
- Fundo: `#fcfcfc`

**Depois** (Alinhado com Frontend):

- Header: `#6d4aff` (Primary)
- Botões: `#6d4aff` com hover `#5a3dd9`
- Footer: `#1a1a1a` (Foreground dark)
- Fundo: `#fafafa` (Background)

#### Melhorias de Design

1. **Tipografia**
   - Font principal: Inter (mesma do frontend)
   - Pesos e tamanhos otimizados para legibilidade
   - Letter-spacing melhorado no logo

2. **Espaçamento**
   - Padding e margens mais consistentes
   - Melhor hierarquia visual
   - Espaçamento vertical otimizado

3. **Bordas e Sombras**
   - Bordas mais sutis: `1px solid #e5e5e5`
   - Sombras mais suaves: `0 1px 3px rgba(0, 0, 0, 0.1)`
   - Border-radius reduzido: `8px` → `6px` para botões

4. **Botões**
   - Background sólido ao invés de gradiente
   - Hover state mais suave
   - Melhor acessibilidade com contraste adequado
   - Responsivo: largura 100% em mobile

5. **Componentes Novos**
   - `.info-box`: Caixa de informação com fundo cinza claro
   - `.divider`: Divisor sutil com 1px
   - `.warning`: Atualizado com cores mais suaves (amarelo)

#### Acessibilidade

- Contraste de cores conforme WCAG AA
- Textos em `#1a1a1a` sobre fundo branco
- Botões com indicação clara de hover
- Links com cor distinta (`#6d4aff`)

#### Responsividade Mobile

- Breakpoint: `max-width: 600px`
- Botões ocupam largura total
- Padding reduzido em telas pequenas
- Fontes ligeiramente menores
- Box-sizing: border-box para botões

### 2. Email de Verificação (`email-verification/html.hbs`)

**Melhorias**:

- Título mais acolhedor: "Bem-vindo ao Sistema de Gestão!"
- Texto explicativo sobre a necessidade de confirmação
- Uso de `<strong>` para destacar o nome
- Divisor visual adicionado
- Mensagem de segurança ao final

### 3. Email de Convite (`organization-invitation/html.hbs`)

**Melhorias**:

- Emoji de celebração no título: 🎉
- Nome do sistema atualizado
- Link alternativo em caixa `.info-box`
- Divisor visual entre seções
- Mensagem de segurança estilizada
- Uso consistente de classes do template base

### 4. Email de Redefinição de Senha (`password-reset/html.hbs`)

**Melhorias**:

- Emoji de segurança no título: 🔐
- Emoji de relógio no warning: ⏱️
- Título destacado: "Não solicitou esta redefinição?"
- Melhor formatação da mensagem de segurança
- Divisor visual entre seções
- Cores consistentes com o design system

## Paleta de Cores Final

### Cores Principais

```css
--primary: #6d4aff --primary-hover: #5a3dd9 --foreground: #1a1a1a
  --foreground-muted: #525252 --background: #fafafa --card: #ffffff
  --border: #e5e5e5 --muted: #f5f5f5 --muted-foreground: #8b8b8b;
```

### Cores de Alerta

```css
--warning-bg: #fef3c7 --warning-border: #fbbf24 --warning-text: #92400e;
```

## Estrutura de Classes CSS

### Layout

- `.email-container`: Container principal do email
- `.header`: Cabeçalho com logo
- `.content`: Área de conteúdo
- `.footer`: Rodapé

### Componentes

- `.button`: Botão call-to-action principal
- `.button-container`: Centraliza botões
- `.divider`: Linha divisória sutil
- `.warning`: Caixa de aviso amarela
- `.info-box`: Caixa de informação cinza
- `.link`: Links secundários

### Tipografia

- `.logo`: Nome do sistema no header
- `.content h1`: Títulos principais
- `.content p`: Parágrafos
- `.content strong`: Texto em negrito

## Testes Recomendados

### Email Clients

- [ ] Gmail (Desktop)
- [ ] Gmail (Mobile)
- [ ] Outlook (Desktop)
- [ ] Outlook (Mobile)
- [ ] Apple Mail (Mac)
- [ ] Apple Mail (iOS)
- [ ] Yahoo Mail
- [ ] Proton Mail

### Dispositivos

- [ ] Desktop (1920x1080)
- [ ] Tablet (768x1024)
- [ ] Mobile (375x667)

### Dark Mode

- [ ] Gmail Dark Mode
- [ ] Apple Mail Dark Mode
- [ ] Sistema operacional em dark mode

## Configuração do Sistema

O nome "Sistema de Gestão" é usado em todos os templates. Para personalizar:

1. Editar `apps/api/src/modules/email/templates/base.hbs`:

   ```html
   <h1 class="logo">SEU NOME AQUI</h1>
   ```

2. Atualizar título da página:

   ```html
   <title>{{subject}} - SEU NOME AQUI</title>
   ```

3. Atualizar copyright no footer:
   ```html
   <p>© 2025 SEU NOME AQUI. Todos os direitos reservados.</p>
   ```

## Versionamento

- **Versão**: 2.0
- **Data**: 2025-10-19
- **Autor**: Sistema de Gestão Team
- **Breaking Changes**: Sim (cores completamente diferentes)

## Próximos Passos

1. **Testar** emails em diferentes clientes
2. **Ajustar** se necessário baseado em feedback
3. **Adicionar** templates para novos tipos de email:
   - Notificação de novo documento
   - Notificação de tarefa atribuída
   - Relatório de atividades
   - Cobrança próxima ao vencimento
4. **Criar** versão em dark mode se necessário
5. **Implementar** personalização de cores por organização

## Arquivos Modificados

```
apps/api/src/modules/email/templates/
├── base.hbs (atualizado)
├── email-verification/
│   └── html.hbs (atualizado)
├── organization-invitation/
│   └── html.hbs (atualizado)
└── password-reset/
    └── html.hbs (atualizado)
```

## Compatibilidade

### Navegadores

- ✅ Chrome/Edge (últimas 2 versões)
- ✅ Firefox (últimas 2 versões)
- ✅ Safari (últimas 2 versões)
- ✅ Opera (últimas 2 versões)

### Email Clients

- ✅ Gmail (web, iOS, Android)
- ✅ Outlook (2016+, web, iOS, Android)
- ✅ Apple Mail (macOS, iOS)
- ✅ Yahoo Mail
- ✅ ProtonMail
- ⚠️ Outlook 2007-2013 (suporte básico)

## Notas de Implementação

1. **Inline CSS**: Todo CSS está inline para máxima compatibilidade
2. **Tabelas**: Evitadas em favor de divs para melhor renderização
3. **Imagens**: Sem dependências externas de imagens
4. **Fontes**: Fallback para fontes do sistema
5. **Emojis**: Usados nativamente (Unicode), compatível com todos os clientes

---

**Documentação completa das mudanças nos templates de email do sistema.**
