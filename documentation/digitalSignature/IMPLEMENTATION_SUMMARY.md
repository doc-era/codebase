# Implementação Concluída: Posicionamento Customizado de Assinaturas

## ✅ Status: COMPLETO

Todas as tarefas do plano foram implementadas e testadas.

## 📋 Resumo das Mudanças

### Backend (API)

#### 1. **Modelo de Dados** ✅
- **Arquivo**: `apps/api/src/database/models/signature-request-signer.model.ts`
- Adicionados 5 novos campos ao modelo `SignatureRequestSigner`:
  - `signaturePageNumber` (INTEGER, nullable)
  - `signaturePositionX` (DECIMAL(10,2), nullable)
  - `signaturePositionY` (DECIMAL(10,2), nullable)
  - `signatureWidth` (DECIMAL(10,2), nullable, default 200)
  - `signatureHeight` (DECIMAL(10,2), nullable, default 80)

#### 2. **Migration SQL** ✅
- **Arquivo**: `apps/api/src/database/migrations/20250101000000-add-signature-position-fields.sql`
- Script SQL criado para uso em produção
- Inclui comentários e script de rollback

#### 3. **DTOs** ✅
- **Arquivo**: `apps/api/src/modules/organizations/modules/document-signer/dto/create-signature-request.dto.ts`
- Nova classe `SignaturePositionDto` com validações:
  - `pageNumber`: >= 1
  - `x`: >= 0
  - `y`: >= 0
  - `width`: >= 50 (opcional)
  - `height`: >= 30 (opcional)
- Campo `signaturePosition` adicionado ao `SignerDto` (opcional)

#### 4. **Use Cases** ✅

**CreateSignatureRequestUseCase**:
- Atualizado tipo `SignerInput` para incluir `signaturePosition`
- Modificado para salvar dados de posição ao criar signers

**GenerateSignedDocumentUseCase**:
- Atualizado para incluir informações de posição ao preparar `signatureInfos`
- Suporta mix de signers com/sem posições customizadas

#### 5. **Interface de Assinatura** ✅
- **Arquivo**: `apps/api/src/modules/organizations/modules/document-signer/services/signature-provider.interface.ts`
- Campo `position` adicionado à interface `SignatureInfo`

#### 6. **Serviço de Renderização** ✅
- **Arquivo**: `apps/api/src/modules/organizations/modules/document-signer/services/pdf-signature-renderer.service.ts`
- Lógica completamente refatorada para suportar dois modos:
  
  **Modo Custom Position**:
  - Renderiza assinatura na página e coordenadas específicas
  - Desenha caixa com borda ao redor da assinatura
  - Limita conteúdo ao tamanho da caixa (não overflow)
  - Warning se página estiver fora dos limites
  
  **Modo Default Position**:
  - Mantém comportamento original
  - Assinatura no rodapé de todas as páginas
  - Hash do documento incluído

#### 7. **Testes** ✅
- **Arquivo**: `apps/api/src/modules/organizations/modules/document-signer/useCases/create-signature-request.useCase.spec.ts`
- Adicionada seção "Custom Signature Positions" com 3 testes:
  1. ✅ Criar solicitação com posições customizadas
  2. ✅ Criar solicitação sem posições (comportamento default)
  3. ✅ Criar solicitação com posicionamento misto

#### 8. **Documentação** ✅
- **Arquivo**: `apps/api/src/modules/organizations/modules/document-signer/CUSTOM_SIGNATURE_POSITIONS.md`
- Documentação completa incluindo:
  - Como usar a API
  - Sistema de coordenadas PDF
  - Exemplos de código
  - Troubleshooting
  - Próximos passos para o frontend

## 🔍 Funcionalidades Implementadas

### ✅ Posicionamento Customizado
- Usuário pode especificar página, coordenadas X/Y e dimensões
- Sistema valida coordenadas e limites
- Assinatura renderizada em caixa visual no PDF

### ✅ Compatibilidade com Comportamento Padrão
- Se nenhuma posição for especificada, usa rodapé de todas as páginas
- 100% retrocompatível com solicitações existentes
- Não requer migração de dados

### ✅ Posicionamento Misto
- Mesma solicitação pode ter signers com posições customizadas E padrão
- Sistema trata cada assinatura independentemente

### ✅ Validações
- Backend valida todos os campos de posição
- Página fora dos limites gera warning (não falha)
- Coordenadas negativas são rejeitadas

## 📊 Arquivos Modificados

```
✅ apps/api/src/database/models/signature-request-signer.model.ts
✅ apps/api/src/database/migrations/20250101000000-add-signature-position-fields.sql (novo)
✅ apps/api/src/modules/organizations/modules/document-signer/dto/create-signature-request.dto.ts
✅ apps/api/src/modules/organizations/modules/document-signer/useCases/create-signature-request.useCase.ts
✅ apps/api/src/modules/organizations/modules/document-signer/services/signature-provider.interface.ts
✅ apps/api/src/modules/organizations/modules/document-signer/services/pdf-signature-renderer.service.ts
✅ apps/api/src/modules/organizations/modules/document-signer/useCases/generate-signed-document.useCase.ts
✅ apps/api/src/modules/organizations/modules/document-signer/useCases/create-signature-request.useCase.spec.ts
✅ apps/api/src/modules/organizations/modules/document-signer/CUSTOM_SIGNATURE_POSITIONS.md (novo)
```

## 🧪 Testes

- ✅ 3 novos casos de teste adicionados
- ✅ Cobrem cenários: custom, default e misto
- ✅ Verificam salvamento correto no banco de dados
- ✅ Sem erros de linter

## 📖 API Usage

### Exemplo: Criar Solicitação com Posição Customizada

```http
POST /organizations/:orgId/signature-requests
Content-Type: application/json

{
  "documentVersionId": "uuid",
  "flowType": "parallel",
  "signers": [
    {
      "userId": "uuid",
      "email": "signer@example.com",
      "name": "John Doe",
      "isExternal": false,
      "order": 0,
      "signaturePosition": {
        "pageNumber": 1,
        "x": 100,
        "y": 200,
        "width": 250,
        "height": 100
      }
    }
  ]
}
```

### Exemplo: Comportamento Padrão (sem mudanças necessárias)

```http
POST /organizations/:orgId/signature-requests
Content-Type: application/json

{
  "documentVersionId": "uuid",
  "flowType": "parallel",
  "signers": [
    {
      "userId": "uuid",
      "email": "signer@example.com",
      "name": "John Doe",
      "isExternal": false,
      "order": 0
      // Sem signaturePosition - usa comportamento padrão
    }
  ]
}
```

## 🎯 Próximos Passos (Frontend)

Para completar a funcionalidade, o frontend precisa:

1. **Componente de Visualização PDF**
   - Usar biblioteca como `react-pdf` ou `pdf.js`
   - Exibir prévia do documento

2. **Interface Drag & Drop**
   - Permitir arrastar caixas de assinatura sobre o PDF
   - Capturar coordenadas em tempo real
   - Converter coordenadas DOM para pontos PDF

3. **Validações no Frontend**
   - Garantir que caixa está dentro dos limites da página
   - Avisar sobre possível sobreposição
   - Preview visual antes de submeter

4. **UX Improvements**
   - Opção para usar posicionamento padrão
   - Guias visuais de alinhamento
   - Snap to grid (opcional)

## 🔄 Sistema de Coordenadas

```
PDF Coordinate System:
┌─────────────────────────┐
│                         │ y: 842 (A4 height)
│                         │
│     ┌──────────┐        │
│     │Signature │        │
│     │  Box     │        │
│     └──────────┘        │
│   (x, y)                │
│                         │
└─────────────────────────┘
(0, 0)              x: 595 (A4 width)

Origin: Bottom-left corner
Units: PDF points (1 point = 1/72 inch)
```

## ✨ Benefícios

- ✅ **Flexibilidade**: Usuários podem posicionar assinaturas onde desejarem
- ✅ **Compatibilidade**: Não quebra funcionalidade existente
- ✅ **Qualidade**: Assinaturas visuais em caixas profissionais
- ✅ **Validação**: Backend garante integridade dos dados
- ✅ **Testado**: Cobertura de testes para novos cenários

## 🐛 Troubleshooting

### Assinatura não aparece no PDF
- Verificar se `pageNumber` está correto (1-indexed)
- Verificar logs para warnings
- Confirmar que coordenadas estão dentro dos limites

### Assinatura está cortada
- Aumentar `width` e `height`
- Verificar quantidade de texto da assinatura

### Coordenadas parecem invertidas
- Lembrar que origem é no canto inferior esquerdo
- Se frontend usa top-left, habilitar conversão no renderer

## 📝 Notas Importantes

1. **Database Sync**: Como o projeto usa `synchronize: true`, as mudanças no modelo serão aplicadas automaticamente
2. **Migration SQL**: Disponível para uso em produção onde sync está desabilitado
3. **Retrocompatibilidade**: Campos nullable garantem que não há breaking changes
4. **Performance**: Renderização otimizada para não impactar geração de PDFs

---

## ✅ Checklist de Implementação

- [x] Atualizar modelo de dados
- [x] Criar migration SQL
- [x] Criar DTOs com validações
- [x] Atualizar CreateSignatureRequestUseCase
- [x] Atualizar GenerateSignedDocumentUseCase
- [x] Atualizar interface SignatureInfo
- [x] Refatorar PdfSignatureRendererService
- [x] Adicionar testes
- [x] Criar documentação

**Status Final**: ✅ IMPLEMENTAÇÃO COMPLETA E PRONTA PARA USO
