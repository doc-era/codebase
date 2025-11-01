import {
  Controller,
  Post,
  Body,
  Param,
  Req,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { SignDocumentDto } from '../dto/sign-document.dto';
import { AuthenticateAndSignUseCase } from '../useCases/authenticate-and-sign.useCase';

@ApiTags('Organizations - Document Signer')
@Controller('signature-requests')
export class SignDocumentController {
  constructor(
    private readonly authenticateAndSignUseCase: AuthenticateAndSignUseCase,
  ) {}

  @Post(':requestId/signers/:signerId/sign')
  @ApiOperation({ summary: 'Assinar documento (não requer autenticação JWT)' })
  async handle(
    @Param('requestId') signatureRequestId: string,
    @Param('signerId') signerId: string,
    @Body() body: SignDocumentDto,
    @Req() request: Request,
  ) {
    return this.authenticateAndSignUseCase.execute({
      signatureRequestId,
      signerId,
      email: body.email,
      password: body.password,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'],
    });
  }
}

