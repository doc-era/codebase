# Custom Signature Positions - Implementação

## Visão Geral

Esta funcionalidade permite que o criador de uma solicitação de assinatura defina posições customizadas onde cada assinatura será renderizada no PDF, ao invés de usar o comportamento padrão (rodapé de todas as páginas).

## Mudanças Implementadas

### 1. Modelo de Dados

**Arquivo**: `apps/api/src/database/models/signature-request-signer.model.ts`

Novos campos adicionados:
- `signaturePageNumber`: Número da página onde a assinatura será colocada (1-indexed)
- `signaturePositionX`: Coordenada X em pontos PDF
- `signaturePositionY`: Coordenada Y em pontos PDF
- `signatureWidth`: Largura da caixa de assinatura (default: 200)
- `signatureHeight`: Altura da caixa de assinatura (default: 80)

### 2. Migration SQL

**Arquivo**: `apps/api/src/database/migrations/20250101000000-add-signature-position-fields.sql`

Script SQL para adicionar as colunas no banco de dados (para uso em produção onde `synchronize` deve estar desabilitado).

### 3. DTOs

**Arquivo**: `apps/api/src/modules/organizations/modules/document-signer/dto/create-signature-request.dto.ts`

Nova classe `SignaturePositionDto`:
```typescript
{
  pageNumber: number;  // 1-indexed
  x: number;          // PDF points
  y: number;          // PDF points
  width?: number;     // Optional, default 200
  height?: number;    // Optional, default 80
}
```

Campo `signaturePosition` adicionado ao `SignerDto` (opcional).

### 4. Use Cases

**CreateSignatureRequestUseCase**: Atualizado para aceitar e salvar dados de posição ao criar signers.

**GenerateSignedDocumentUseCase**: Atualizado para passar informações de posição ao renderizador de assinaturas.

### 5. Serviços

**PdfSignatureRendererService**: Modificado para suportar dois modos:
- **Custom Position**: Renderiza assinatura na página e posição especificadas dentro de uma caixa com borda
- **Default Position**: Mantém comportamento original (rodapé de todas as páginas)

### 6. Interface

**SignatureInfo**: Adicionado campo `position` opcional com informações de posicionamento.

## Como Usar

### Criando Solicitação com Posições Customizadas

```typescript
POST /organizations/:orgId/signature-requests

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

### Comportamento Padrão (Retrocompatível)

Se `signaturePosition` não for fornecido, o sistema usa o comportamento padrão:

```typescript
{
  "signers": [
    {
      "userId": "uuid",
      "email": "signer@example.com",
      "name": "John Doe",
      "isExternal": false,
      "order": 0
      // Sem signaturePosition - usará rodapé de todas as páginas
    }
  ]
}
```

### Comportamento Misto

É possível ter alguns signers com posição customizada e outros com posição padrão na mesma solicitação.

## Sistema de Coordenadas

- **Origem**: Canto inferior esquerdo da página (padrão PDF)
- **Unidade**: Pontos PDF (1 ponto = 1/72 polegada)
- **X**: Aumenta da esquerda para a direita
- **Y**: Aumenta de baixo para cima

### Conversão de Coordenadas

Se o frontend enviar coordenadas com origem no canto superior esquerdo (comum em interfaces web), descomente a linha no `PdfSignatureRendererService`:

```typescript
const pdfY = height - signature.position.y - signature.position.height;
```

## Tamanhos Comuns de Páginas PDF

- **A4**: 595 x 842 pontos (210 x 297 mm)
- **Letter**: 612 x 792 pontos (8.5 x 11 polegadas)

## Testes

Três novos casos de teste foram adicionados em `create-signature-request.useCase.spec.ts`:

1. **Posição Customizada**: Verifica que posições são salvas corretamente
2. **Posição Padrão**: Verifica retrocompatibilidade (campos null)
3. **Posicionamento Misto**: Verifica que ambos os modos funcionam simultaneamente

Execute os testes:
```bash
npm run test create-signature-request.useCase.spec.ts
```

## Frontend - Próximos Passos

Para implementar a interface de posicionamento no frontend:

1. **Biblioteca de Visualização PDF**: Usar `react-pdf` ou `pdf.js`
2. **Componente Drag & Drop**: Permitir arrastar caixas de assinatura
3. **Captura de Coordenadas**: Converter coordenadas do DOM para pontos PDF
4. **Validações**:
   - Assinatura dentro dos limites da página
   - Não sobrepor texto importante (opcional)
   - Preview visual antes de submeter

### Exemplo de Estrutura Frontend

```typescript
interface SignatureBox {
  signerId: string;
  pageNumber: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

// Componente para cada signatário
<SignaturePositionSelector
  pdfUrl={documentUrl}
  onPositionChange={(position) => handlePositionChange(signerId, position)}
/>
```

## Validações

### Backend (Implementadas)
- ✅ pageNumber >= 1
- ✅ x >= 0
- ✅ y >= 0
- ✅ width >= 50
- ✅ height >= 30
- ⚠️ Página fora dos limites: Log de warning, assinatura ignorada

### Frontend (A Implementar)
- Assinatura dentro dos limites da página
- Prevenção de sobreposição (opcional)
- Feedback visual ao usuário

## Compatibilidade

- ✅ **Retrocompatível**: Solicitações antigas continuam funcionando
- ✅ **Misto**: Pode combinar posições customizadas e padrão
- ✅ **Database**: Campos nullable não quebram registros existentes

## Notas Importantes

1. **Coordenadas PDF**: Origem no canto inferior esquerdo
2. **Validação de Página**: Se página não existir, assinatura é ignorada com warning
3. **Tamanho da Caixa**: Conteúdo que não cabe é truncado
4. **Hash do Documento**: Ainda é incluído no rodapé quando há assinaturas padrão

## Troubleshooting

### Assinatura não aparece
- Verificar se `pageNumber` está dentro do número de páginas do documento
- Verificar se coordenadas X,Y estão dentro dos limites da página
- Verificar logs para warnings

### Assinatura cortada
- Aumentar `width` e `height` da caixa de assinatura
- Ajustar posição Y para garantir espaço suficiente

### Coordenadas invertidas
- Verificar se está usando o sistema de coordenadas PDF correto (origem no canto inferior esquerdo)
- Se necessário, habilitar conversão de coordenadas no renderer

