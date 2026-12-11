import {
  Controller,
  Post,
  UploadedFile,
  Req,
  UseInterceptors,
  HttpStatus,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiTags,
  ApiOperation,
  ApiConsumes,
  ApiResponse,
  ApiBody,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { requestLocale } from '../../../../../shared/i18n/request-locale';
import { AppException } from '../../../../../shared/i18n/app.exception';
import { ValidateSignedDocumentUseCase } from '../useCases/validate-signed-document.useCase';

@ApiTags('Public - Document Validation')
@Controller('public/validate-document')
export class ValidateDocumentByFileController {
  constructor(
    private readonly validateSignedDocumentUseCase: ValidateSignedDocumentUseCase,
  ) {}

  @Post('file')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: 10 * 1024 * 1024, // 10MB
      },
      fileFilter: (req, file, cb) => {
        if (file.mimetype !== 'application/pdf') {
          cb(
            new AppException(HttpStatus.BAD_REQUEST, 'errors.signing.onlyPdf'),
            false,
          );
        } else {
          cb(null, true);
        }
      },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    summary: 'Validate a signed document by uploading the PDF file',
    description:
      'Validate a document signed by the platform by uploading the PDF file. The system will calculate the document hash and verify it against our database. Returns limited signature information without sensitive data.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: 'PDF file to validate (max 10MB)',
        },
      },
    },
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
    status: 400,
    description: 'Invalid file (not PDF or exceeds size limit)',
  })
  @ApiResponse({
    status: 404,
    description: 'Document not found',
  })
  @ApiResponse({
    status: 429,
    description: 'Too many requests',
  })
  async validate(
    @UploadedFile() file: Express.Multer.File,
    @Req() req: Request,
  ) {
    if (!file) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.noFileUploaded',
      );
    }

    return this.validateSignedDocumentUseCase.execute({
      fileBuffer: file.buffer,
      locale: requestLocale(req),
    });
  }
}
