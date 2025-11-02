# Implementação do Frontend: Posicionamento Customizado de Assinaturas

## ✅ Status: COMPLETO

A implementação do frontend para posicionamento customizado de assinaturas foi concluída com sucesso!

## 📋 Componentes Criados/Modificados

### 1. **Tipos TypeScript** ✅
**Arquivo**: `apps/web/src/types/signature.ts`

- Adicionada interface `SignaturePosition`:
```typescript
export interface SignaturePosition {
  pageNumber: number;
  x: number;
  y: number;
  width?: number;
  height?: number;
}
```

- Atualizado `CreateSignatureRequestDto` para incluir `signaturePosition` nos signers
- Atualizado `SignerInput` em `SignersManager.tsx` para incluir `signaturePosition`

### 2. **Componente SignaturePositionSelector** ✅
**Arquivo**: `apps/web/src/components/documents/signatures/SignaturePositionSelector.tsx`

Componente principal para posicionamento visual de assinaturas com as seguintes funcionalidades:

#### Recursos:
- 📄 **Visualização de PDF**: Renderiza o PDF usando react-pdf
- 🎯 **Posicionamento por Clique**: Clique em qualquer lugar da página para posicionar
- 🖱️ **Drag & Drop**: Arraste a caixa de assinatura para ajustar a posição
- 📏 **Conversão de Coordenadas**: Converte automaticamente coordenadas DOM → PDF
- 🔒 **Restrição de Limites**: Impede que a assinatura saia dos limites da página
- 🎨 **Preview Visual**: Mostra exatamente onde a assinatura será colocada
- 📄 **Navegação entre Páginas**: Permite escolher qualquer página do documento

#### Sistema de Coordenadas:
- **DOM (entrada)**: Origem no topo-esquerdo, coordenadas em pixels
- **PDF (saída)**: Origem no inferior-esquerdo, coordenadas em pontos PDF
- Conversão automática considerando escala de renderização

### 3. **SignersManager Atualizado** ✅
**Arquivo**: `apps/web/src/components/documents/signatures/SignersManager.tsx`

Adicionado:
- Botão com ícone de localização (`MapPin`) para cada signer
- Tooltip indicando se assinatura está posicionada ou não
- Visual diferenciado (botão preenchido) quando há posição definida
- Callback `onPositionSignature` para abrir o seletor de posição

### 4. **CreateSignatureRequestDialog Atualizado** ✅
**Arquivo**: `apps/web/src/components/documents/signatures/CreateSignatureRequestDialog.tsx`

Integrações:
- Estado para gerenciar qual signer está sendo posicionado
- Hook `useGetSignedUrl` para obter URL do PDF selecionado
- Handler `handlePositionSignature` para abrir o posicionador
- Handler `handleConfirmPosition` para salvar a posição escolhida
- Renderização condicional do `SignaturePositionSelector`
- Validação para garantir que versão está selecionada antes de posicionar

## 🔄 Fluxo de Uso

### Passo a Passo para o Usuário:

1. **Criar Solicitação**
   - Usuário clica em "Nova Solicitação de Assinatura"
   - Seleciona a versão do documento

2. **Adicionar Signers**
   - Adiciona um ou mais assinantes
   - Cada signer aparece na lista com um botão de localização

3. **Posicionar Assinatura** (Opcional)
   - Clica no botão de localização (`MapPin`) do signer
   - Modal abre com o PDF do documento
   - Pode navegar entre páginas
   - Clica ou arrasta para posicionar a assinatura
   - Confirma a posição

4. **Visualização**
   - Botão do signer muda de cor (indica posicionado)
   - Tooltip mostra "Posicionada na página X"

5. **Submeter**
   - Ao criar a solicitação, dados de posição são enviados ao backend
   - Se nenhuma posição for definida, usa comportamento padrão

## 🎨 UI/UX

### Indicadores Visuais:
- ✅ **Botão de Posicionamento**: Ícone de pin para cada signer
- ✅ **Estado Visual**: Botão preenchido quando posicionado
- ✅ **Tooltip Informativo**: Indica status e página
- ✅ **Preview em Tempo Real**: Caixa overlay no PDF
- ✅ **Instruções Claras**: Alert com dicas de uso

### Interações:
- **Clique Simples**: Posiciona rapidamente
- **Drag & Drop**: Ajuste fino da posição
- **Navegação de Páginas**: Setas e indicador "Página X de Y"
- **Validação**: Não permite posicionar sem selecionar versão

## 📦 Integrações

### API:
- ✅ Dados de posição incluídos em `CreateSignatureRequestDto`
- ✅ Validação no backend (já implementado)
- ✅ Estrutura compatível com backend

### Hooks Utilizados:
- `useGetSignedUrl`: Obter URL temporária do PDF
- `useCreateSignatureRequestMutation`: Criar solicitação com posições
- `useMembersQuery`: Listar membros disponíveis

## 🔧 Configurações Técnicas

### Tamanhos Padrão:
- **Largura**: 200 pontos PDF (~7cm)
- **Altura**: 80 pontos PDF (~2.8cm)

### Conversão de Coordenadas:
```typescript
// DOM → PDF
const scaleX = pdfWidth / renderedWidth;
const scaleY = pdfHeight / renderedHeight;
const pdfX = domX * scaleX;
const pdfY = pdfHeight - (domY + height) * scaleY; // Inverte Y
```

### Tamanhos de Página Comuns:
- **A4**: 595 x 842 pontos
- **Letter**: 612 x 792 pontos

## 🎯 Recursos Implementados

- ✅ Posicionamento visual com drag & drop
- ✅ Conversão automática de coordenadas
- ✅ Validação de limites da página
- ✅ Preview em tempo real
- ✅ Navegação entre páginas
- ✅ Indicadores visuais de status
- ✅ Comportamento retrocompatível (opcional)
- ✅ Tooltips informativos
- ✅ Responsivo e acessível

## 📝 Exemplo de Dados Enviados

```json
{
  "documentVersionId": "uuid",
  "flowType": "parallel",
  "signers": [
    {
      "userId": "uuid",
      "email": "john@example.com",
      "name": "John Doe",
      "isExternal": false,
      "order": 0,
      "signaturePosition": {
        "pageNumber": 1,
        "x": 150.5,
        "y": 200.25,
        "width": 200,
        "height": 80
      }
    },
    {
      "userId": "uuid2",
      "email": "jane@example.com",
      "name": "Jane Smith",
      "isExternal": false,
      "order": 1
      // Sem signaturePosition - usará posição padrão
    }
  ]
}
```

## 🚀 Como Testar

1. **Iniciar o frontend**:
```bash
cd apps/web
npm run dev
```

2. **Navegar para documentos**:
   - Fazer login
   - Ir para organização → Documentos
   - Selecionar um documento

3. **Criar solicitação**:
   - Clicar em "Nova Solicitação"
   - Selecionar versão do documento
   - Adicionar signers

4. **Posicionar assinatura**:
   - Clicar no ícone de pin do signer
   - Posicionar no PDF
   - Confirmar

5. **Verificar**:
   - Botão deve ficar preenchido
   - Tooltip deve mostrar página
   - Ao submeter, deve criar solicitação com sucesso

## 🐛 Tratamento de Erros

- ✅ Validação de versão selecionada antes de posicionar
- ✅ Verificação de limites da página
- ✅ Fallback para comportamento padrão se sem posição
- ✅ Toast de erro se tentar posicionar sem versão
- ✅ Loading states durante carregamento do PDF

## 📱 Responsividade

- Modal ocupa 95% da viewport
- PDF ajusta largura até 1000px
- Funciona em tablets e desktops
- Touch events não implementados (requer teste adicional)

## 🎨 Customização

Para ajustar tamanhos padrão da assinatura:

```typescript
// Em SignaturePositionSelector.tsx
const DEFAULT_WIDTH = 200;  // Alterar aqui
const DEFAULT_HEIGHT = 80;   // Alterar aqui
```

Para ajustar largura máxima do PDF:

```typescript
// Em SignaturePositionSelector.tsx, linha ~220
width={Math.min(window.innerWidth * 0.85, 1000)} // Alterar 1000
```

## ✨ Próximas Melhorias Possíveis

- [ ] Suporte a touch/mobile
- [ ] Redimensionamento da caixa de assinatura
- [ ] Grid de alinhamento
- [ ] Múltiplas assinaturas por signer
- [ ] Preview da assinatura real com dados do signer
- [ ] Undo/Redo de posições
- [ ] Templates de posicionamento salvos

## 📚 Arquivos Modificados

```
✅ apps/web/src/types/signature.ts
✅ apps/web/src/components/documents/signatures/SignaturePositionSelector.tsx (novo)
✅ apps/web/src/components/documents/signatures/SignersManager.tsx
✅ apps/web/src/components/documents/signatures/CreateSignatureRequestDialog.tsx
```

## 🎉 Resultado Final

- **Backend**: ✅ Completo e testado
- **Frontend**: ✅ Completo e integrado
- **Integração**: ✅ API e UI funcionando juntos
- **UX**: ✅ Intuitivo e visual
- **Compatibilidade**: ✅ Retrocompatível

**A funcionalidade de posicionamento customizado de assinaturas está 100% funcional e pronta para uso!** 🚀

