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
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { ResetPasswordUseCase } from '../useCases/reset-password.useCase';
import { ResetPasswordDto } from '../dtos/reset-password.dto';

@ApiTags('Authentication')
@Controller('auth/reset-password')
export class ResetPasswordController {
  constructor(private readonly resetPasswordUseCase: ResetPasswordUseCase) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Redefinir senha com token' })
  @ApiResponse({
    status: 200,
    description: 'Senha redefinida com sucesso',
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
  @ApiResponse({
    status: 401,
    description: 'Não autorizado - token inválido ou expirado',
  })
  async resetPassword(@Body() body: ResetPasswordDto, @Req() req: Request) {
    return this.resetPasswordUseCase.execute({
      ...body,
      locale: requestLocale(req),
    });
  }
}
