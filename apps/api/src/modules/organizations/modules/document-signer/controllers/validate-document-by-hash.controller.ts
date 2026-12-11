import { Controller, Post, Body, Req } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import type { Request } from 'express';
import { Throttle } from '@nestjs/throttler';
import { ValidateSignedDocumentUseCase } from '../useCases/validate-signed-document.useCase';
import { requestLocale } from '../../../../../shared/i18n/request-locale';
import { ValidateDocumentByHashDto } from '../dto/validate-document.dto';

@ApiTags('Public - Document Validation')
@Controller('public/validate-document')
export class ValidateDocumentByHashController {
  constructor(
    private readonly validateSignedDocumentUseCase: ValidateSignedDocumentUseCase,
  ) {}

  @Post('hash')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiOperation({
    summary: 'Validate a signed document by its visual hash',
    description:
      'Validate a document signed by the platform by providing the visual hash (SHA-256) displayed in the signed PDF. Returns limited signature information without sensitive data.',
  })
  @ApiResponse({
    status: 200,
    description: 'Document validated successfully',
    schema: {
      type: 'object',
      properties: {
        documentName: { type: 'string', example: 'Contract Agreement.pdf' },
        signedDate: { type: 'string', format: 'date-time' },
        visualDocumentHash: {
          type: 'string',
          example:
            'c12071bafe5dfeefe119ff19104f83c27c7a5aa9e52b445b0ddb2e4d305a62cf',
        },
        signatures: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              signerName: { type: 'string', example: 'John Doe' },
              signingDate: { type: 'string', format: 'date-time' },
              authenticationMethod: {
                type: 'string',
                example: 'Email/Password',
              },
            },
          },
        },
        signaturesCount: { type: 'number', example: 2 },
        organizationName: {
          type: 'string',
          example: 'Acme Corp',
          nullable: true,
        },
      },
    },
  })
  @ApiResponse({
    status: 404,
    description: 'Document not found',
  })
  @ApiResponse({
    status: 429,
    description: 'Too many requests',
  })
  async validate(@Body() dto: ValidateDocumentByHashDto, @Req() req: Request) {
    return this.validateSignedDocumentUseCase.execute({
      visualDocumentHash: dto.hash,
      locale: requestLocale(req),
    });
  }
}
