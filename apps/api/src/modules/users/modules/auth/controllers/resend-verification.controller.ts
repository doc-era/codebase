import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { requestLocale } from '../../../../../shared/i18n/request-locale';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { ResendVerificationEmailUseCase } from '../useCases/resend-verification-email.useCase';
import { ResendVerificationDto } from '../dtos/resend-verification.dto';

@ApiTags('users/auth')
@Controller('users/auth')
export class ResendVerificationController {
  constructor(
    private readonly resendVerificationEmailUseCase: ResendVerificationEmailUseCase,
  ) {}

  @Post('resend-verification')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reenviar email de verificação' })
  @ApiResponse({
    status: 200,
    description: 'Email de verificação enviado com sucesso',
  })
  @ApiResponse({
    status: 404,
    description: 'Usuário não encontrado',
  })
  @ApiResponse({
    status: 400,
    description: 'Email já foi verificado',
  })
  async resendVerification(
    @Body() dto: ResendVerificationDto,
    @Req() req: Request,
  ) {
    return this.resendVerificationEmailUseCase.execute({
      email: dto.email,
      locale: requestLocale(req),
    });
  }
}
