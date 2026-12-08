import {
  Controller,
  Post,
  HttpCode,
  HttpStatus,
  UseGuards,
  Req,
  Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { setAuthCookies } from '../../../../../shared/auth/auth-cookies';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { RefreshUseCase } from '../useCases/refresh.useCase';

@ApiTags('Admin Authentication')
@Controller('admin/auth/refresh')
export class RefreshController {
  constructor(private readonly refreshUseCase: RefreshUseCase) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard('admin-jwt'))
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Renovar token de acesso',
    description: 'Gera um novo token JWT com validade estendida',
  })
  @ApiResponse({
    status: 200,
    description: 'Token renovado com sucesso',
    schema: {
      type: 'object',
      properties: {
        accessToken: { type: 'string' },
      },
    },
  })
  @ApiResponse({
    status: 401,
    description: 'Não autorizado - token inválido ou expirado',
  })
  async refresh(
    @Req() req: Request & { user: { id: string; email: string } },
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.refreshUseCase.execute({
      adminId: req.user.id,
      email: req.user.email,
    });
    setAuthCookies(req, res, 'admin', result.accessToken);
    return result;
  }
}
