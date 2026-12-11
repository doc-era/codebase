import {
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { requestLocale } from '../../../../../shared/i18n/request-locale';
import { Throttle } from '@nestjs/throttler';
import { FORGOT_PASSWORD_THROTTLE } from '../../../../../shared/throttle/throttle-limits';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { ForgotPasswordUseCase } from '../useCases/forgot-password.useCase';
import { ForgotPasswordDto } from '../dtos/forgot-password.dto';

@ApiTags('Authentication')
@Controller('auth/forgot-password')
export class ForgotPasswordController {
  constructor(private readonly forgotPasswordUseCase: ForgotPasswordUseCase) {}

  @Post()
  @Throttle(FORGOT_PASSWORD_THROTTLE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Solicitar redefinição de senha' })
  @ApiResponse({
    status: 200,
    description: 'Solicitação de redefinição de senha processada',
    schema: {
      type: 'object',
      properties: {
        message: { type: 'string' },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Requisição inválida - erro de validação',
  })
  async forgotPassword(@Body() body: ForgotPasswordDto, @Req() req: Request) {
    return this.forgotPasswordUseCase.execute({
      ...body,
      locale: requestLocale(req),
    });
  }
}
