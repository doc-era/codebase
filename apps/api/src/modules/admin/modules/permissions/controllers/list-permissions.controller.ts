import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { ListPermissionsUseCase } from '../useCases/list-permissions.useCase';

@ApiTags('Admin Permissions')
@Controller('admin/permissions')
export class ListPermissionsController {
  constructor(
    private readonly listPermissionsUseCase: ListPermissionsUseCase,
  ) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard('admin-jwt'))
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Listar todas as permissões disponíveis',
    description: 'Retorna lista de todas as permissões do sistema',
  })
  @ApiResponse({
    status: 200,
    description: 'Permissões listadas com sucesso',
    schema: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          name: { type: 'string', example: 'users.view' },
          description: { type: 'string', example: 'View users' },
          resource: { type: 'string', example: 'users' },
          action: { type: 'string', example: 'view' },
        },
      },
    },
  })
  @ApiResponse({
    status: 401,
    description: 'Não autorizado - token inválido ou expirado',
  })
  async listPermissions() {
    return this.listPermissionsUseCase.execute();
  }
}
