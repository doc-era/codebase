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
import { Throttle } from '@nestjs/throttler';
import { RESEND_VERIFICATION_THROTTLE } from '../../../../../shared/throttle/throttle-limits';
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
  @Throttle(RESEND_VERIFICATION_THROTTLE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reenviar email de verificação' })
  @ApiResponse({
    status: 200,
    description:
      'Sempre a mesma resposta, exista ou não uma conta pendente para o email (o email só é enviado se existir)',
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
