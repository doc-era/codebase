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

@ApiTags('Authentication')
@Controller('auth/login')
export class LoginController {
  constructor(private readonly loginUseCase: LoginUseCase) {}

  @Post()
  @SkipCsrf()
  @Throttle(LOGIN_THROTTLE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Fazer login com email e senha' })
  @ApiResponse({
    status: 200,
    description: 'Usuário logado com sucesso',
    schema: {
      type: 'object',
      properties: {
        user: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            email: { type: 'string' },
            firstName: { type: 'string' },
            lastName: { type: 'string' },
            isActive: { type: 'boolean' },
            lastLoginAt: { type: 'string', format: 'date-time' },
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
  @ApiResponse({
    status: 423,
    description: 'Bloqueado - conta temporariamente bloqueada',
  })
  async login(
    @Body() body: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.loginUseCase.execute(body);
    setAuthCookies(req, res, 'user', result.accessToken);
    // accessToken stays in the body until every web deploy reads the cookie
    return result;
  }
}
