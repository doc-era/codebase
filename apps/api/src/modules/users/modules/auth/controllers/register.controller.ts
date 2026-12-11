import {
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { RegisterUseCase } from '../useCases/register.useCase';
import { RegisterDto } from '../dtos/register.dto';
import { requestLocale } from '../../../../../shared/i18n/request-locale';

@ApiTags('Authentication')
@Controller('auth/register')
export class RegisterController {
  constructor(private readonly registerUseCase: RegisterUseCase) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Registrar um novo usuário' })
  @ApiResponse({
    status: 201,
    description: 'Usuário registrado com sucesso',
    schema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        email: { type: 'string' },
        firstName: { type: 'string' },
        lastName: { type: 'string' },
        isActive: { type: 'boolean' },
        createdAt: { type: 'string', format: 'date-time' },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Requisição inválida - erro de validação',
  })
  @ApiResponse({
    status: 409,
    description: 'Conflito - usuário já existe',
  })
  async register(@Body() body: RegisterDto, @Req() req: Request) {
    return this.registerUseCase.execute({
      ...body,
      language: requestLocale(req),
    });
  }
}
