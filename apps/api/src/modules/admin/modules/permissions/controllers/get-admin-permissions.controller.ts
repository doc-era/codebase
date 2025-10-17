import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  UseGuards,
  Request,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { GetAdminPermissionsUseCase } from '../useCases/get-admin-permissions.useCase';

@ApiTags('Admin Permissions')
@Controller('admin/auth/permissions')
export class GetAdminPermissionsController {
  constructor(
    private readonly getAdminPermissionsUseCase: GetAdminPermissionsUseCase,
  ) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard('admin-jwt'))
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Obter permissões do administrador autenticado',
    description: 'Retorna lista de permissões do admin logado',
  })
  @ApiResponse({
    status: 200,
    description: 'Permissões retornadas com sucesso',
    schema: {
      type: 'object',
      properties: {
        permissions: {
          type: 'array',
          items: { type: 'string' },
          example: ['users.view', 'users.create', 'admins.view'],
        },
      },
    },
  })
  @ApiResponse({
    status: 401,
    description: 'Não autorizado - token inválido ou expirado',
  })
  async getPermissions(@Request() req: any) {
    return this.getAdminPermissionsUseCase.execute({
      adminId: req.user.id,
    });
  }
}
