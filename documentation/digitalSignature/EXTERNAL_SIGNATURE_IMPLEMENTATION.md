# Implementação de Assinatura Externa

## 📋 Visão Geral

Sistema completo de assinatura digital para usuários externos com verificação em duas etapas através de código enviado por email.

**Data de Implementação:** Novembro 2024  
**Status:** ✅ Completo e Funcional

---

## 🔐 Arquitetura de Segurança

### Fluxo de Autenticação em Duas Etapas

**Etapa 1 - Acesso ao Documento:**
1. Usuário clica no link do email (token de acesso único)
2. Solicita código de 6 dígitos (enviado por email)
3. Código válido por 1 hora
4. Após verificação, recebe session token (válido 15 minutos)
5. Visualiza o PDF

**Etapa 2 - Execução da Assinatura:**
1. Preenche CPF (validação completa com dígitos verificadores)
2. Envia session token + CPF
3. Sistema valida e cria registro de assinatura
4. Email de confirmação é enviado

### Tokens e Segurança

| Token | Validade | Uso | Armazenamento |
|-------|----------|-----|---------------|
| `access_token` | 30 dias | Link inicial no email | `signature_request_signers.access_token` |
| `access_code` | 1 hora | Código de 6 dígitos | `signature_access_codes.access_code` |
| `session_token` | 15 minutos | Autorização para assinar | `signature_access_codes.session_token` |

### Rate Limiting

- **Solicitação de código:** Máximo 3 códigos por hora por signer
- **Validação de código:** Máximo 10 tentativas por hora por IP
- **Códigos de uso único:** Marcados como usados após verificação

---

## 🗄️ Database

### Nova Tabela: `signature_access_codes`

```sql
CREATE TABLE signature_access_codes (
  id UUID PRIMARY KEY,
  signer_id UUID REFERENCES signature_request_signers(id),
  access_code VARCHAR(6), -- Código de 6 dígitos
  code_type access_code_type, -- 'signing' ou 'download'
  expires_at TIMESTAMP,
  used_at TIMESTAMP,
  session_token VARCHAR(512), -- Gerado após verificação
  session_expires_at TIMESTAMP,
  session_used_at TIMESTAMP,
  ip_address VARCHAR(45),
  created_at TIMESTAMP,
  
  -- Índices
  INDEX (signer_id, code_type),
  INDEX (access_code),
  INDEX (session_token),
  UNIQUE INDEX (signer_id, code_type) WHERE used_at IS NULL
);
```

### Atualização: `signatures`

```sql
ALTER TABLE signatures 
ADD COLUMN additional_validation JSONB;
```

Armazena:
```json
{
  "cpf": "12345678901",
  "codeType": "email"
}
```

---

## 📧 Sistema de Emails

### 1. Convite de Assinatura

**Trigger:** Evento `signature-request.created`  
**Destinatário:** Cada signer (especialmente externos)  
**Conteúdo:**
- Nome do solicitante
- Nome do documento
- Organização
- Link para assinar: `https://app.docera.com/sign/{access_token}`
- Mensagem opcional

**Arquivos:**
- Consumer: `signatureRequestCreated.consumer.ts`
- Use Case: `signatureInvitation.useCase.ts`
- Templates: `signature-invitation/html.hbs` + `text.txt`

### 2. Código de Acesso

**Trigger:** POST `/public/sign/:token/request-code`  
**Destinatário:** Email do signer (confirmado)  
**Conteúdo:**
- Código de 6 dígitos
- Validade (1 hora)
- Instruções de uso

**Arquivos:**
- Use Case: `signingAccessCode.useCase.ts`
- Templates: `signing-access-code/html.hbs` + `text.txt`

---

## 🌐 API Pública

### Endpoints Implementados

#### 1. GET `/public/sign/:token/info`

Retorna informações básicas sobre a solicitação de assinatura.

**Response:**
```typescript
{
  signerName: string;
  documentName: string;
  organizationName: string;
  requesterName: string;
  status: 'pending' | 'signed' | 'declined';
  expiresAt: string | null;
  message: string | null;
}
```

**Validações:**
- Token válido
- Token não expirado
- Solicitação não cancelada

---

#### 2. POST `/public/sign/:token/request-code`

Gera e envia código de 6 dígitos por email.

**Request:**
```typescript
{
  email: string; // Deve corresponder ao email do signer
}
```

**Response:**
```typescript
{
  message: string;
  expiresIn: number; // 3600 (1 hora em segundos)
}
```

**Validações:**
- Token válido
- Email corresponde ao signer
- Status = 'pending'
- Rate limit: 3 códigos/hora
- Invalida códigos anteriores não usados

---

#### 3. POST `/public/sign/:token/verify-code`

Valida código e retorna session token + URL do documento.

**Request:**
```typescript
{
  code: string; // 6 dígitos
}
```

**Response:**
```typescript
{
  sessionToken: string;
  documentUrl: string; // Signed URL do S3 (15min)
  documentName: string;
  signerId: string;
  requestId: string;
  canSign: boolean;
  expiresIn: number; // 900 (15 minutos)
}
```

**Validações:**
- Código válido
- Código não usado
- Código não expirado
- Status = 'pending'

**Ações:**
- Marca código como usado
- Gera session token (crypto.randomBytes(32))
- Gera signed URL do S3 para o PDF

---

#### 4. POST `/public/sign/:token/execute`

Executa a assinatura do documento.

**Request:**
```typescript
{
  sessionToken: string;
  cpf: string; // 11 dígitos
}
```

**Response:**
```typescript
{
  success: boolean;
  message: string;
  signatureId: string;
}
```

**Validações:**
- Session token válido
- Session token não usado
- Session token não expirado
- CPF válido (dígitos verificadores)
- Status = 'pending'

**Ações:**
- Marca session token como usado
- Cria registro em `signatures`
- Atualiza signer status para 'signed'
- Se todos assinaram: publica evento `signature-request.completed`

---

## 🎨 Frontend

### Componentes Criados

#### 1. CodeInput Component

**Localização:** `components/ui/CodeInput.tsx`

Input especializado para código de 6 dígitos com:
- Auto-focus entre campos
- Suporte a paste
- Navegação com teclado (setas, backspace)
- Validação de apenas números
- Disabled state

**Props:**
```typescript
{
  length?: number; // Default: 6
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  className?: string;
}
```

---

#### 2. Página de Assinatura Externa

**Localização:** `app/sign/[token]/page.tsx`

**Fluxo completo com 7 steps:**

1. **loading** - Carrega informações do token
2. **info** - Exibe informações, solicita email
3. **request-code** - (transição automática)
4. **verify-code** - Input de 6 dígitos
5. **view-document** - Preview do PDF em iframe
6. **execute-signature** - Input de CPF e confirmação
7. **success** - Mensagem de sucesso

**Features:**
- Layout público (sem sidebar)
- Header com logo Doc Era
- Formulários progressivos
- Validação em tempo real
- Loading states
- Error handling
- Toast notifications

---

### Hooks de API

#### 1. useSignatureInfo

Query para obter informações básicas.

```typescript
const { data, isLoading, error } = useSignatureInfo({
  token: string,
  enabled?: boolean
});
```

---

#### 2. useRequestSigningCode

Mutation para solicitar código de acesso.

```typescript
const mutation = useRequestSigningCode();

mutation.mutate({
  token: string,
  email: string
});
```

---

#### 3. useVerifySigningCode

Mutation para verificar código.

```typescript
const mutation = useVerifySigningCode();

mutation.mutate({
  token: string,
  code: string
});
```

---

#### 4. useExecuteSignature

Mutation para executar assinatura.

```typescript
const mutation = useExecuteSignature();

mutation.mutate({
  token: string,
  sessionToken: string,
  cpf: string
});
```

---

### Utilities

#### Validação de CPF

**Localização:** `lib/validation/cpfValidation.ts`

**Funções:**

```typescript
// Valida CPF (incluindo dígitos verificadores)
validateCPF(cpf: string): boolean

// Formata CPF: XXX.XXX.XXX-XX
formatCPF(cpf: string): string

// Remove formatação
cleanCPF(cpf: string): string

// Mascara CPF: XXX.***.***-XX
maskCPF(cpf: string): string
```

**Validação Completa:**
- 11 dígitos
- Não aceita sequências repetidas (111.111.111-11)
- Valida primeiro dígito verificador
- Valida segundo dígito verificador

---

## 🔧 Configuração e Uso

### 1. Rodar Migrações

```bash
cd apps/api
npm run migration:run
```

Isso criará:
- Tabela `signature_access_codes`
- Enum `access_code_type`
- Campo `additional_validation` em `signatures`

---

### 2. Variáveis de Ambiente

```env
# Frontend
NEXT_PUBLIC_API_URL=http://localhost:3001

# Backend
FRONTEND_URL=http://localhost:3000
FROM_EMAIL=noreply@docera.com.br
```

---

### 3. Testar Fluxo Completo

**A. Criar Signature Request (via interface autenticada):**
```bash
POST /organizations/{orgId}/signature-requests
{
  "documentVersionId": "...",
  "flowType": "parallel",
  "signers": [{
    "email": "externo@email.com",
    "name": "João Silva",
    "isExternal": true,
    "order": 0
  }]
}
```

**B. Email será enviado automaticamente**

**C. Usuário acessa link no email:**
```
https://app.docera.com/sign/{access_token}
```

**D. Fluxo na interface:**
1. Ver informações → Inserir email
2. Solicitar código → Código enviado por email
3. Inserir código de 6 dígitos
4. Visualizar PDF
5. Inserir CPF e assinar

---

## 📊 Logs e Monitoramento

### Logs Importantes

**Consumer de Convites:**
```
Sent signature invitation email to {email} for request {requestId}
```

**Solicitação de Código:**
```
Access code generated for signer {signerId} ({email})
```

**Verificação de Código:**
```
Signing code verified for signer {signerId}. Session token generated.
```

**Execução de Assinatura:**
```
Signature created for signer {signerId} on request {requestId}
All signers completed for request {requestId}. Publishing completion event.
```

---

## 🧪 Testing

### Teste Manual com Postman

**1. Obter Info:**
```http
GET http://localhost:3001/public/sign/{token}/info
```

**2. Solicitar Código:**
```http
POST http://localhost:3001/public/sign/{token}/request-code
Content-Type: application/json

{
  "email": "externo@email.com"
}
```

**3. Verificar Código:**
```http
POST http://localhost:3001/public/sign/{token}/verify-code
Content-Type: application/json

{
  "code": "123456"
}
```

**4. Executar Assinatura:**
```http
POST http://localhost:3001/public/sign/{token}/execute
Content-Type: application/json

{
  "sessionToken": "abc123...",
  "cpf": "12345678901"
}
```

---

## 🎯 Próximas Implementações (Pendentes)

### 1. Sistema de Download

- Email de confirmação pós-assinatura
- Página pública `/download-signed/{signerId}`
- Código de acesso para download (válido 10 minutos)
- Endpoints para gerar signed URL do documento assinado

### 2. Melhorias de UX

- Countdown visual para expiração de códigos
- Preview de assinatura antes de executar
- Histórico de tentativas
- Suporte a múltiplos idiomas

### 3. Segurança Adicional

- Autenticação biométrica (opcional)
- Geolocalização
- Verificação de dispositivo

---

## 📚 Referências

**Arquivos Backend:**
- `apps/api/src/modules/organizations/modules/document-signer/`
  - `useCases/get-signature-info-by-token.useCase.ts`
  - `useCases/request-signing-code.useCase.ts`
  - `useCases/verify-signing-code.useCase.ts`
  - `useCases/execute-external-signature.useCase.ts`
  - `events/signatureRequestCreated.consumer.ts`

**Arquivos Frontend:**
- `apps/web/src/app/sign/[token]/page.tsx`
- `apps/web/src/components/ui/CodeInput.tsx`
- `apps/web/src/lib/validation/cpfValidation.ts`
- `apps/web/src/hooks/api/signatures/external/`

**Database:**
- `apps/api/db/migrations/20251101000009-create-signature-access-codes-table.js`
- `apps/api/db/migrations/20251101000010-add-additional-validation-to-signatures.js`

---

## ✅ Checklist de Implementação

- [x] Database migrations
- [x] Models e types
- [x] Sistema de emails (templates + use cases)
- [x] Consumer para envio automático de convites
- [x] 4 endpoints públicos de API
- [x] 4 use cases backend
- [x] Rate limiting
- [x] Session tokens
- [x] Validação de CPF
- [x] 4 hooks de API frontend
- [x] Componente CodeInput
- [x] Página completa de assinatura
- [x] Integração em modules
- [x] Sem erros de linter
- [ ] Sistema de download (pendente)
- [ ] Testes E2E (pendente)
- [ ] Documentação de API (Swagger)

---

**Última atualização:** Novembro 2024  
**Desenvolvido por:** Time Doc Era

