import {
  Controller,
  Post,
  HttpCode,
  HttpStatus,
  UseGuards,
  Req,
  Res,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { clearAuthCookies } from '../../../../../shared/auth/auth-cookies';
import { SkipCsrf } from '../../../../../shared/csrf/csrf.guard';
import { OptionalJwtAuthGuard } from '../guards/optional-jwt-auth.guard';

@ApiTags('Authentication')
@Controller('auth/logout')
export class LogoutController {
  @Post()
  @SkipCsrf()
  @HttpCode(HttpStatus.OK)
  // Optional: an expired or revoked session must still clear its cookies
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({
    summary: 'Fazer logout',
    description: 'Remove os cookies de sessão do usuário',
  })
  @ApiResponse({
    status: 200,
    description: 'Logout realizado com sucesso',
    schema: {
      type: 'object',
      properties: {
        message: { type: 'string', example: 'Logout realizado com sucesso' },
      },
    },
  })
  logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    clearAuthCookies(req, res, 'user');
    return {
      message: 'Logout realizado com sucesso',
    };
  }
}
