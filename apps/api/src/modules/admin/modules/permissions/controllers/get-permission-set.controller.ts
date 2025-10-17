import {
  Controller,
  Get,
  Param,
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
import { GetPermissionSetUseCase } from '../useCases/get-permission-set.useCase';
import { AdminPermissionsGuard } from '../guards/admin-permissions.guard';
import { RequireAdminPermissions } from '../decorators/require-admin-permissions.decorator';

@ApiTags('Admin Permissions')
@Controller('admin/permission-sets')
export class GetPermissionSetController {
  constructor(
    private readonly getPermissionSetUseCase: GetPermissionSetUseCase,
  ) {}

  @Get(':id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard('admin-jwt'), AdminPermissionsGuard)
  @RequireAdminPermissions('permissions.manage')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Obter conjunto de permissões',
    description:
      'Retorna detalhes completos do conjunto com permissões e admins',
  })
  @ApiResponse({
    status: 200,
    description: 'Conjunto retornado com sucesso',
  })
  @ApiResponse({
    status: 403,
    description: 'Permissão insuficiente',
  })
  @ApiResponse({
    status: 404,
    description: 'Conjunto não encontrado',
  })
  async get(@Param('id') id: string) {
    return this.getPermissionSetUseCase.execute({ id });
  }
}
