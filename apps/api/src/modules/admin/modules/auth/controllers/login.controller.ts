import {
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  Req,
  Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { setAuthCookies } from '../../../../../shared/auth/auth-cookies';
import { SkipCsrf } from '../../../../../shared/csrf/csrf.guard';
import { Throttle } from '@nestjs/throttler';
import { LOGIN_THROTTLE } from '../../../../../shared/throttle/throttle-limits';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { LoginUseCase } from '../useCases/login.useCase';
import { LoginDto } from '../dtos/login.dto';

@ApiTags('Admin Authentication')
@Controller('admin/auth/login')
export class LoginController {
  constructor(private readonly loginUseCase: LoginUseCase) {}

  @Post()
  @SkipCsrf()
  @Throttle(LOGIN_THROTTLE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Fazer login como administrador' })
  @ApiResponse({
    status: 200,
    description: 'Administrador logado com sucesso',
    schema: {
      type: 'object',
      properties: {
        admin: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            email: { type: 'string' },
            firstName: { type: 'string' },
            lastName: { type: 'string' },
            isActive: { type: 'boolean' },
            lastLoginAt: {
              type: 'string',
              format: 'date-time',
              nullable: true,
            },
          },
        },
        accessToken: { type: 'string' },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Requisição inválida - erro de validação',
  })
  @ApiResponse({
    status: 401,
    description: 'Não autorizado - credenciais inválidas',
  })
  async login(
    @Body() body: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.loginUseCase.execute(body);
    setAuthCookies(req, res, 'admin', result.accessToken);
    // accessToken stays in the body until every web deploy reads the cookie
    return result;
  }
}
