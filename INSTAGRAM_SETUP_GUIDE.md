# 📱 Guia de Configuração do Instagram Business Account

Este guia explica como configurar o Facebook App e Instagram Business Account para publicação automática.

---

## 📋 Pré-requisitos

Antes de começar, você precisa ter:

1. ✅ **Conta do Facebook** (pessoal ou business)
2. ✅ **Página do Facebook** criada
3. ✅ **Conta Business do Instagram** vinculada à Página do Facebook
4. ✅ **Facebook Developers Account** (gratuito)

---

## 🏗️ Parte 1: Criar e Configurar o Facebook App

### Passo 1: Acessar o Facebook Developers

1. Acesse: https://developers.facebook.com/
2. Faça login com sua conta do Facebook
3. Clique em **"My Apps"** no menu superior

### Passo 2: Criar Novo App

1. Clique em **"Create App"**
2. Selecione o tipo: **"Business"**
3. Clique em **"Next"**
4. Preencha as informações:
   ```
   Display Name: Shopee Assistant (ou o nome que preferir)
   App Contact Email: seu@email.com
   Business Account: [Selecione ou crie uma]
   ```
5. Clique em **"Create App"**
6. Complete a verificação de segurança (CAPTCHA)

### Passo 3: Adicionar Instagram Graph API

1. No dashboard do app, na seção **"Add products to your app"**
2. Procure por **"Instagram Graph API"**
3. Clique em **"Set Up"**

### Passo 4: Configurar Facebook Login

1. No dashboard, procure por **"Facebook Login"**
2. Clique em **"Set Up"**
3. Escolha **"Web"** como plataforma
4. Pule o tutorial rápido

### Passo 5: Configurar Settings > Basic

1. Vá para **"Settings" > "Basic"** no menu lateral
2. Anote as seguintes informações:
   ```
   App ID: [Seu App ID - já está no .env]
   App Secret: [Clique em "Show" e anote - já está no .env]
   ```
3. Preencha os campos obrigatórios:
   ```
   App Domains: localhost
   Privacy Policy URL: https://seu-site.com/privacy (obrigatório para produção)
   Terms of Service URL: https://seu-site.com/terms (opcional)
   ```
4. Role até **"Add Platform"**
5. Selecione **"Website"**
6. Em **"Site URL"**, adicione: `http://localhost:3000`
7. Clique em **"Save Changes"**

### Passo 6: Configurar OAuth Redirect URIs

1. No menu lateral, vá para **"Facebook Login" > "Settings"**
2. Em **"Valid OAuth Redirect URIs"**, adicione:
   ```
   http://localhost:3030/instagram/auth/callback
   http://localhost:3000/auth/instagram/callback
   ```
3. Clique em **"Save Changes"**

### Passo 7: Solicitar Permissões Avançadas

1. Vá para **"App Review" > "Permissions and Features"**
2. Procure e solicite as seguintes permissões:

   **Para Instagram:**
   - ✅ `instagram_basic` - Informações básicas da conta
   - ✅ `instagram_content_publish` - Publicar posts

   **Para Facebook Pages:**
   - ✅ `pages_read_engagement` - Ler dados da página
   - ✅ `pages_show_list` - Listar páginas do usuário

3. Para cada permissão:
   - Clique em **"Request Advanced Access"**
   - Preencha o formulário explicando o uso
   - Para desenvolvimento, use **"Get Advanced Access"** (não requer revisão)

⚠️ **Importante:** Durante o desenvolvimento, seu app está em modo de desenvolvimento e só funciona com contas de teste. Para produção, você precisará submeter o app para revisão.

---

## 🎭 Parte 2: Adicionar Usuários de Teste (Desenvolvimento)

### Enquanto o app está em modo de desenvolvimento:

1. Vá para **"Roles" > "Test Users"** no menu do app
2. Ou adicione sua própria conta:
   - Vá para **"Roles" > "Roles"**
   - Clique em **"Add People"**
   - Adicione seu Facebook pessoal como **"Administrator"** ou **"Developer"**

---

## 📱 Parte 3: Configurar Instagram Business Account

### Passo 1: Criar/Configurar Página do Facebook

1. Se ainda não tem, crie uma Página do Facebook:
   - Acesse: https://www.facebook.com/pages/create
   - Siga os passos para criar uma página business

### Passo 2: Vincular Instagram à Página

1. Vá para sua Página do Facebook
2. Clique em **"Settings"** (Configurações)
3. No menu lateral, clique em **"Instagram"**
4. Clique em **"Connect Account"** (Conectar Conta)
5. Faça login com sua conta do Instagram
6. Confirme a vinculação

⚠️ **Importante:** Sua conta do Instagram deve ser uma **Business Account** ou **Creator Account**.

### Passo 3: Converter Instagram para Business (se necessário)

1. Abra o app do Instagram
2. Vá para **Perfil** > **Menu (☰)** > **Settings**
3. Vá para **Account** > **Switch to Professional Account**
4. Escolha **"Business"**
5. Conecte à sua Página do Facebook quando solicitado

---

## 🔧 Parte 4: Verificar Configurações no .env

Seu arquivo `.env` já está configurado:

```bash
# Instagram/Facebook OAuth
FACEBOOK_APP_ID=817124371488934
FACEBOOK_APP_SECRET=a22c7b0a2b17375ee4be5de491825f93
FACEBOOK_REDIRECT_URI=http://localhost:3030/instagram/auth/callback
INSTAGRAM_API_VERSION=v21.0

# Encryption (para tokens)
ENCRYPTION_KEY=JfOzVAWdJNBJxQhFtW5KZ8KT8sHhwFZoqLs1ARnceDreFWfAPigXVRWN1Y0ULjLk
```

✅ **Tudo configurado corretamente!**

---

## 🧪 Parte 5: Testar a Integração

### Passo 1: Iniciar os Servidores

```bash
# Terminal 1 - API (porta 3030)
cd apps/api
npm run start:dev

# Terminal 2 - Frontend (porta 3000)
cd apps/web
npm run dev
```

### Passo 2: Acessar a Aplicação

1. Abra o navegador em: `http://localhost:3000`
2. Faça login na aplicação
3. Vá para **Dashboard** > **Configurações** (Settings)
4. Procure pela seção **"Instagram"**

### Passo 3: Conectar Instagram

1. Clique no botão **"Conectar Instagram"**
2. Você será redirecionado para o Facebook OAuth
3. Faça login com sua conta do Facebook
4. Autorize as permissões solicitadas
5. Você será redirecionado de volta para a aplicação
6. Verifique se aparece:
   - ✅ Status: Conectado
   - ✅ Nome do usuário Instagram
   - ✅ Nome da Página Facebook
   - ✅ Data de expiração do token

### Passo 4: Testar Publicação

1. Vá para **Dashboard** > **Produtos**
2. Selecione um produto
3. Vá para a aba **"Posts"**
4. Crie um post para Instagram
5. Clique em **"Publicar Agora"** ou **"Agendar"**
6. Verifique no Instagram se o post foi publicado

---

## 🔍 Troubleshooting

### ❌ Erro: "Redirect URI Mismatch"

**Solução:**

1. Verifique se o `FACEBOOK_REDIRECT_URI` no `.env` está correto
2. Verifique se você adicionou a mesma URL em "Valid OAuth Redirect URIs" no Facebook App

### ❌ Erro: "App Not Set Up"

**Solução:**

1. Verifique se o Instagram Graph API foi adicionado ao app
2. Verifique se as permissões foram concedidas

### ❌ Erro: "No Instagram Business Account Found"

**Solução:**

1. Verifique se sua conta Instagram é Business/Creator
2. Verifique se o Instagram está vinculado à Página do Facebook
3. No app do Instagram, vá em Settings > Account > Linked Accounts > Facebook

### ❌ Erro: "Invalid Access Token"

**Solução:**

1. Desconecte e reconecte o Instagram na aplicação
2. Verifique se o `FACEBOOK_APP_ID` e `FACEBOOK_APP_SECRET` estão corretos
3. Verifique se o app do Facebook está ativo (não bloqueado)

### ❌ Erro: "This content isn't available"

**Solução:**

1. Adicione sua conta como Administrator/Developer no app do Facebook
2. Ou coloque o app em modo de produção (requer revisão)

---

## 🚀 Próximos Passos (Produção)

Quando estiver pronto para publicar:

1. **Atualizar URLs**

   ```bash
   # .env de produção
   FACEBOOK_REDIRECT_URI=https://api.seu-dominio.com/instagram/auth/callback
   ```

2. **Adicionar URLs de Produção**
   - No Facebook App Settings > Basic:
     - App Domains: `seu-dominio.com`
     - Site URL: `https://seu-dominio.com`
   - No Facebook Login Settings:
     - Valid OAuth Redirect URIs: `https://api.seu-dominio.com/instagram/auth/callback`

3. **Submeter para Revisão**
   - Vá para App Review > Permissions and Features
   - Solicite revisão das permissões:
     - `instagram_content_publish`
     - `pages_read_engagement`
     - `pages_show_list`
   - Forneça um vídeo demonstrando o uso
   - Aguarde aprovação (geralmente 2-7 dias)

4. **Mudar para Produção**
   - Vá para Settings > Basic
   - Mude o App Mode de "Development" para "Live"

---

## 📚 Links Úteis

- **Facebook Developers Console:** https://developers.facebook.com/
- **Instagram Graph API Docs:** https://developers.facebook.com/docs/instagram-api
- **App Review Guidelines:** https://developers.facebook.com/docs/app-review
- **Instagram Platform Policy:** https://developers.facebook.com/docs/instagram-platform

---

## ✅ Checklist Final

- [ ] Facebook App criado
- [ ] Instagram Graph API adicionada
- [ ] Facebook Login configurado
- [ ] Permissões solicitadas (instagram_basic, instagram_content_publish, pages_read_engagement)
- [ ] OAuth Redirect URIs configurados
- [ ] Página do Facebook criada
- [ ] Instagram Business vinculado à Página
- [ ] Variáveis de ambiente configuradas
- [ ] Teste de conexão realizado
- [ ] Teste de publicação realizado

---

**🎉 Pronto! Sua integração com Instagram está configurada e funcionando!**

Para dúvidas ou problemas, consulte a documentação oficial do Facebook/Instagram Graph API.









