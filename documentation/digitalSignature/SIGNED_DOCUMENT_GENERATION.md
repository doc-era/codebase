# Geração Automática de Documentos Assinados

## Visão Geral

Este documento descreve a implementação do sistema de geração automática de documentos assinados, que cria versões assinadas dos PDFs com assinaturas visuais embutidas quando todas as assinaturas de uma solicitação são coletadas.

## Arquitetura

### Fluxo de Eventos

```
1. Usuário assina documento
   ↓
2. Sistema verifica se todas assinaturas foram coletadas
   ↓
3. Se sim, publica evento "signature-request.completed"
   ↓
4. Event consumer processa o evento
   ↓
5. Use case gera PDF assinado com assinaturas visuais
   ↓
6. Calcula hash SHA-256 do documento final
   ↓
7. Faz upload do PDF assinado para S3
   ↓
8. Cria registro SignedDocumentVersion
```

### Componentes Implementados

#### 1. Signature Provider Interface (`signature-provider.interface.ts`)

Interface abstrata que define como diferentes métodos de assinatura devem renderizar informações:

```typescript
export interface ISignatureProvider {
  renderSignatureInfo(signature: SignatureInfo): string[];
  getSignatureMetadata(signature: SignatureInfo): Record<string, unknown>;
  getAuthMethodLabel(): string;
}
```

**Propósito**: Permite extensibilidade futura para suportar certificados ICP Brasil ou outros métodos de assinatura.

#### 2. Email Password Signature Provider (`email-password-signature-provider.service.ts`)

Implementação concreta para assinaturas via email/senha:

- Renderiza informações básicas: nome, email, data/hora, método de autenticação
- Formata datas no padrão brasileiro (pt-BR)
- Prepara metadados para armazenamento

#### 3. PDF Signature Renderer Service (`pdf-signature-renderer.service.ts`)

Serviço responsável pela manipulação do PDF usando `pdf-lib`:

**Funcionalidades**:
- Carrega PDF original
- Adiciona rodapé em todas as páginas com:
  - Hash SHA-256 do documento
  - Lista de todas as assinaturas (numeradas)
  - Informações de cada assinante
- Usa fonte Helvetica 8pt (discreta, não obscurece o conteúdo)
- Adiciona linha separadora visual

**Layout do Rodapé**:
```
────────────────────────────────────────────────
Hash do documento (SHA-256): abc123...def789

Assinatura 1 de 2:
  Assinado por: João Silva (joao@email.com)
  Data/Hora: 01/11/2024 às 15:30:45
  Autenticação: Email e Senha

Assinatura 2 de 2:
  Assinado por: Maria Santos (maria@email.com)
  Data/Hora: 01/11/2024 às 16:15:22
  Autenticação: Email e Senha
```

#### 4. Generate Signed Document Use Case (`generate-signed-document.useCase.ts`)

Use case principal que orquestra todo o processo:

**Passos**:
1. Busca SignatureRequest com todos os signers e signatures
2. Baixa PDF original do storage (via GetFileUseCase)
3. Prepara informações das assinaturas
4. Gera PDF com assinaturas visuais (primeira passagem com hash temporário)
5. Calcula hash SHA-256 do PDF gerado
6. Regenera PDF com hash real
7. Faz upload do PDF assinado para S3 (`signed-documents/` folder)
8. Salva registro StorageFile
9. Cria registro SignedDocumentVersion com:
   - signatureRequestId
   - documentId
   - originalVersionId
   - storageFileId (novo arquivo assinado)
   - documentHash (SHA-256)
   - hashAlgorithm: 'sha256'
   - signaturesCount
   - metadata (inclui hash do documento original)

**Tratamento de Erros**:
- NotFoundException se signature request não encontrada
- NotFoundException se document version ou storage file não encontrados
- Logs detalhados para debug
- Erros não bloqueiam a fila de mensagens

#### 5. Signature Request Completed Consumer (`signatureRequestCompleted.consumer.ts`)

Event consumer que escuta eventos `signature-request.completed`:

- Exchange: `document_signer`
- Routing Key: `signature-request.completed`
- Queue: `signature-request-completed`
- Aciona GenerateSignedDocumentUseCase
- Captura e loga erros sem bloquear a fila

## Extensibilidade para Certificados ICP Brasil

### Arquitetura Preparada

A implementação atual está preparada para adicionar suporte a certificados digitais ICP Brasil no futuro:

#### 1. Abstração de Provider

A interface `ISignatureProvider` permite múltiplas implementações:

- **Atual**: `EmailPasswordSignatureProvider`
- **Futuro**: `IcpBrasilSignatureProvider`

#### 2. Campos no Banco de Dados

O modelo `Signature` já possui campos para certificados:

```typescript
certificateId: string | null;        // ID do certificado
authenticationMethod: enum;          // 'email_password' | 'certificate'
metadata: Record<string, any>;       // Para detalhes do certificado
```

#### 3. Implementação Futura

Para adicionar certificados ICP Brasil:

1. Criar `IcpBrasilSignatureProvider` implementando `ISignatureProvider`
2. Renderizar informações adicionais:
   - Nome do titular
   - CPF/CNPJ
   - Emissor do certificado
   - Validade
   - Número de série
   - QR Code de validação
3. Adicionar validação criptográfica real
4. Incluir cadeia de certificados no metadata

### Exemplo de Futuro Provider

```typescript
export class IcpBrasilSignatureProvider implements ISignatureProvider {
  public renderSignatureInfo(signature: SignatureInfo): string[] {
    return [
      `Assinado digitalmente por: ${signature.name}`,
      `CPF: ${signature.certificateInfo?.cpf}`,
      `Certificado emitido por: ${signature.certificateInfo?.issuer}`,
      `Válido de ${formatDate(signature.certificateInfo?.validFrom)} até ${formatDate(signature.certificateInfo?.validUntil)}`,
      `Série: ${signature.certificateInfo?.serialNumber}`,
      `Data/Hora: ${formatDate(signature.signedAt)}`,
    ];
  }
  
  public getAuthMethodLabel(): string {
    return 'Certificado Digital ICP-Brasil';
  }
}
```

## Testes

Implementados 7 testes unitários cobrindo:

1. ✅ Geração bem-sucedida de documento assinado
2. ✅ Tratamento de signature request não encontrada
3. ✅ Tratamento de document version/storage file não encontrados
4. ✅ Múltiplas assinaturas
5. ✅ Filtro de signers sem assinatura
6. ✅ Cálculo correto de hash SHA-256
7. ✅ Armazenamento de hash original nos metadados

**Resultado**: Todos os testes passando ✅

## Segurança e Auditoria

### Hash SHA-256

O hash é calculado do PDF **final** (com todas as assinaturas visuais):

- Permite validação de integridade
- Detecta qualquer modificação no documento
- Armazenado junto ao SignedDocumentVersion

### Metadados Armazenados

```json
{
  "signers": [
    {
      "name": "João Silva",
      "email": "joao@email.com",
      "signedAt": "2024-11-01T18:30:45.000Z",
      "authenticationMethod": "email_password"
    }
  ],
  "generatedAt": "2024-11-01T18:35:12.000Z",
  "originalDocumentHash": "abc123...def789"
}
```

### Validação Futura

Com o hash armazenado, é possível:
1. Baixar o PDF assinado
2. Recalcular o hash SHA-256
3. Comparar com o hash armazenado
4. Verificar se o documento foi alterado

## Frontend

A implementação do frontend já está preparada para exibir as versões assinadas:

- **Hook**: `useSignedDocumentVersionsQuery` busca versões assinadas
- **Componente**: `SignedVersionsSection` lista versões com:
  - Hash do documento
  - Número de assinaturas
  - Data de geração
  - Botões para visualizar/baixar
- **Componente**: `SignedVersionCard` exibe detalhes de cada versão

## Configurações Necessárias

### Variáveis de Ambiente

```env
AWS_S3_BUCKET_NAME=your-bucket-name
AWS_REGION=us-east-1
# Para desenvolvimento local (MinIO)
NODE_ENV=development
```

### RabbitMQ

O exchange `document_signer` deve estar configurado no RabbitMQ para publicar e consumir eventos.

## Monitoramento

### Logs

O sistema gera logs detalhados em cada etapa:

```
[GenerateSignedDocumentUseCase] Generating signed document for signature request abc-123
[GenerateSignedDocumentUseCase] Downloading original PDF: documents/org-123/file.pdf
[GenerateSignedDocumentUseCase] Adding 2 signatures to PDF document
[GenerateSignedDocumentUseCase] Calculated document hash: abc123...
[GenerateSignedDocumentUseCase] Uploading signed PDF: documento-assinado-doc-123-1730484912000.pdf
[GenerateSignedDocumentUseCase] Creating SignedDocumentVersion record
[GenerateSignedDocumentUseCase] Successfully generated signed document version: version-123
```

### Possíveis Erros

1. **Signature request não encontrada**: Request foi deletada ou ID inválido
2. **Document version não encontrada**: Versão do documento foi deletada
3. **Erro no download do PDF**: Arquivo não existe no S3 ou problemas de conexão
4. **Erro na geração do PDF**: PDF corrompido ou formato inválido
5. **Erro no upload**: Problemas com S3 ou falta de permissões

## Melhorias Futuras

### Curto Prazo
- [ ] Adicionar retry automático em caso de falha
- [ ] Notificar usuários quando documento assinado estiver pronto
- [ ] Permitir download em lote de múltiplas versões assinadas

### Médio Prazo
- [ ] Implementar suporte a certificados ICP Brasil
- [ ] Adicionar QR Code de validação no rodapé
- [ ] Criar endpoint de validação de hash público
- [ ] Suportar diferentes layouts de assinatura visual

### Longo Prazo
- [ ] Integrar com carimbos de tempo (RFC 3161)
- [ ] Suportar múltiplos formatos (PAdES, CAdES, XAdES)
- [ ] Implementar assinatura em lote
- [ ] Criar dashboard de auditoria de assinaturas

## Dependências

### Novas Dependências Adicionadas

```json
{
  "pdf-lib": "^1.17.1"
}
```

### Dependências Existentes Utilizadas

- `@aws-sdk/client-s3`: Upload/download de arquivos
- `@nestjs/sequelize`: ORM
- `@golevelup/nestjs-rabbitmq`: Mensageria
- `crypto`: Hash SHA-256 (built-in Node.js)

## Conclusão

O sistema de geração automática de documentos assinados está completo e funcional, com:

✅ Arquitetura extensível para futuros métodos de assinatura  
✅ Geração automática via eventos  
✅ Assinaturas visuais no rodapé dos PDFs  
✅ Hash SHA-256 para integridade  
✅ Metadados completos para auditoria  
✅ Testes unitários abrangentes  
✅ Integração com frontend  
✅ Logs detalhados para monitoramento  

A implementação está pronta para produção e preparada para evoluir com certificados digitais ICP Brasil quando necessário.

