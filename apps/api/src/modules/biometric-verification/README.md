# Biometric Verification Module

Sistema completo de verificação biométrica usando AWS Rekognition para comparação de faces entre documento e selfie.

## Visão Geral

Este módulo permite a verificação de identidade de usuários (internos e externos) através da comparação biométrica de fotos. O processo envolve:

1. Geração de um QR code com token único
2. Captura de foto do documento de identificação
3. Captura de selfie
4. Comparação facial usando AWS Rekognition
5. Armazenamento dos resultados para consulta futura

## Características

- ✅ QR code de uso único com expiração de 24 horas
- ✅ Upload seguro de fotos para S3
- ✅ Comparação facial via AWS Rekognition
- ✅ Thresholds configuráveis por variável de ambiente
- ✅ Registro completo para auditoria (IP, user agent, timestamps)
- ✅ Associação com organization_members e signature_request_signers
- ✅ Interface mobile-first para captura de fotos
- 🔄 Preparado para notificações via websocket (futuro)

## Configuração

### Variáveis de Ambiente

Adicione as seguintes variáveis ao seu arquivo `.env`:

```bash
# AWS Rekognition
AWS_REKOGNITION_REGION=us-east-1
AWS_REKOGNITION_SIMILARITY_THRESHOLD=95
AWS_REKOGNITION_CONFIDENCE_THRESHOLD=99

# AWS Credentials (já existentes para S3)
AWS_ACCESS_KEY_ID=your_access_key
AWS_SECRET_ACCESS_KEY=your_secret_key
AWS_S3_BUCKET_NAME=your_bucket_name
AWS_REGION=us-east-1

# Frontend URL (para geração de QR code)
FRONTEND_URL=http://localhost:3000
```

### Thresholds

- **Similarity Threshold**: Percentual mínimo de similaridade entre as faces (padrão: 95%)
- **Confidence Threshold**: Percentual mínimo de confiança da detecção (padrão: 99%)

Valores recomendados:
- Alta segurança: Similarity 95%+, Confidence 99%+
- Média segurança: Similarity 90%+, Confidence 95%+
- Baixa segurança: Similarity 80%+, Confidence 90%+

### Permissões AWS

O usuário IAM precisa das seguintes permissões:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "rekognition:CompareFaces"
      ],
      "Resource": "*"
    },
    {
      "Effect": "Allow",
      "Action": [
        "s3:PutObject",
        "s3:GetObject"
      ],
      "Resource": "arn:aws:s3:::your-bucket-name/*"
    }
  ]
}
```

### Migrations

Execute as migrations para criar as tabelas necessárias:

```bash
cd apps/api
npm run db:migrate
```

Migrations criadas:
- `20251112000000-create-biometric-verifications-table.js`
- `20251112000001-add-biometric-verification-fk-to-members-and-signers.js`

## Uso

### 1. Gerar QR Code

**Endpoint**: `POST /biometric-verification/generate`

```bash
curl -X POST http://localhost:3001/biometric-verification/generate \
  -H "Content-Type: application/json" \
  -d '{
    "organizationId": "optional-org-id",
    "context": "member_verification"
  }'
```

**Resposta**:
```json
{
  "id": "verification-uuid",
  "token": "64-char-hex-token",
  "qrCodeDataUrl": "data:image/png;base64,...",
  "verificationUrl": "http://localhost:3000/biometric-verification/token",
  "expiresAt": "2024-11-13T12:00:00.000Z",
  "status": "pending",
  "createdAt": "2024-11-12T12:00:00.000Z"
}
```

### 2. Fluxo Mobile

O usuário escaneia o QR code e é direcionado para:

`http://localhost:3000/biometric-verification/{token}`

A interface mobile permite:
1. Captura da foto do documento (câmera ou galeria)
2. Captura da selfie (câmera frontal ou galeria)
3. Preview das fotos
4. Submissão para verificação

### 3. Consultar Status

**Endpoint**: `GET /biometric-verification/status/:token`

```bash
curl http://localhost:3001/biometric-verification/status/{token}
```

**Resposta**:
```json
{
  "id": "verification-uuid",
  "status": "completed",
  "isMatch": true,
  "similarityScore": 97.5,
  "confidenceScore": 99.8,
  "usedAt": "2024-11-12T12:05:00.000Z",
  "expiresAt": "2024-11-13T12:00:00.000Z",
  "isExpired": false,
  "createdAt": "2024-11-12T12:00:00.000Z"
}
```

### 4. Vincular a um Membro ou Signer

Após verificação bem-sucedida, você pode associar o registro:

```typescript
// Para organization members
await organizationMember.update({
  biometricVerificationId: verificationId
});

// Para signature request signers
await signatureRequestSigner.update({
  biometricVerificationId: verificationId
});
```

## Estrutura de Arquivos

```
biometric-verification/
├── biometric-verification.module.ts    # Módulo principal
├── services/
│   ├── rekognition.service.ts          # Integração AWS Rekognition
│   └── qr-code-generator.service.ts    # Geração de QR codes
├── useCases/
│   ├── generate-verification-token.useCase.ts
│   ├── submit-biometric-verification.useCase.ts
│   └── check-verification-status.useCase.ts
├── controllers/
│   ├── generate-qr-code.controller.ts
│   ├── submit-biometric-verification.controller.ts
│   └── get-verification-status.controller.ts
├── dto/
│   ├── generate-verification-token.dto.ts
│   └── submit-biometric-verification.dto.ts
└── README.md
```

## Modelo de Dados

### BiometricVerification

```typescript
{
  id: UUID
  token: string (único, 64 chars hex)
  documentPhotoFileId: UUID (FK storage_files)
  selfiePhotoFileId: UUID (FK storage_files)
  similarityScore: number (0-100)
  confidenceScore: number (0-100)
  isMatch: boolean
  verificationStatus: enum (pending, completed, expired, failed)
  usedAt: timestamp
  expiresAt: timestamp
  rekognitionResponse: jsonb
  ipAddress: string
  userAgent: string
  notificationSent: boolean (preparado para websocket)
  createdAt: timestamp
  updatedAt: timestamp
}
```

## Segurança

### Token de Uso Único

- Token é marcado como "usado" após primeira submissão
- Tentativas de reutilização são rejeitadas
- Token expira após 24 horas

### Validações de Upload

- Tamanho máximo: 10MB por foto
- Formatos aceitos: JPEG, PNG
- Validação de tipo MIME

### Auditoria

Cada verificação registra:
- IP address do cliente
- User agent
- Timestamps de criação e uso
- Resposta completa do Rekognition

## Frontend

### Componentes

- **BiometricVerificationFlow**: Orquestrador principal do fluxo
- **CameraCapture**: Captura de fotos (câmera ou galeria)
- **PhotoPreview**: Pré-visualização antes do envio
- **VerificationResult**: Resultado da verificação

### Responsividade

Interface otimizada para mobile com:
- Design mobile-first
- Suporte a câmera nativa
- Upload de galeria como alternativa
- Feedback visual claro

## Testes

Execute os testes:

```bash
cd apps/api
npm test -- biometric-verification
```

## Troubleshooting

### Erro: "Token expirado"
- Tokens são válidos por 24 horas
- Gere um novo QR code

### Erro: "Token já foi utilizado"
- Cada token só pode ser usado uma vez
- Gere um novo QR code para nova verificação

### Erro: "Faces não correspondem"
- Certifique-se de que as fotos estão nítidas
- Verifique iluminação adequada
- Use o mesmo documento que aparece na selfie
- Ajuste os thresholds se necessário

### AWS Rekognition não responde
- Verifique as credenciais AWS
- Confirme permissões IAM
- Verifique região configurada

## Roadmap

- [ ] Notificações websocket em tempo real
- [ ] Integração com Gov.br para e-CPF cloud
- [ ] Suporte a múltiplos idiomas
- [ ] Dashboard de métricas de verificação
- [ ] Webhook para notificações externas

## Suporte

Para dúvidas ou problemas:
1. Consulte a documentação da AWS Rekognition
2. Verifique os logs do serviço
3. Entre em contato com o time de desenvolvimento

---

**Desenvolvido com foco em segurança, usabilidade e conformidade.**

