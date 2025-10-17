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
import { ListPermissionSetsUseCase } from '../useCases/list-permission-sets.useCase';

@ApiTags('Admin Permissions')
@Controller('admin/permission-sets')
export class ListPermissionSetsController {
  constructor(
    private readonly listPermissionSetsUseCase: ListPermissionSetsUseCase,
  ) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard('admin-jwt'))
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Listar todos os conjuntos de permissões',
    description:
      'Retorna lista de todos os conjuntos de permissões com suas permissões',
  })
  @ApiResponse({
    status: 200,
    description: 'Conjuntos de permissões listados com sucesso',
    schema: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          name: { type: 'string', example: 'Super Admin' },
          description: { type: 'string' },
          isActive: { type: 'boolean' },
          permissions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                name: { type: 'string' },
                description: { type: 'string' },
                resource: { type: 'string' },
                action: { type: 'string' },
              },
            },
          },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
    },
  })
  @ApiResponse({
    status: 401,
    description: 'Não autorizado - token inválido ou expirado',
  })
  async listPermissionSets() {
    return this.listPermissionSetsUseCase.execute();
  }
}
