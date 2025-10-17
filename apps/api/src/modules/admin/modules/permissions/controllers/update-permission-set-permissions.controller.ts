import {
  Controller,
  Put,
  Body,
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
import { UpdatePermissionSetPermissionsUseCase } from '../useCases/update-permission-set-permissions.useCase';
import { UpdatePermissionSetPermissionsDto } from '../dtos/update-permission-set-permissions.dto';
import { AdminPermissionsGuard } from '../guards/admin-permissions.guard';
import { RequireAdminPermissions } from '../decorators/require-admin-permissions.decorator';

@ApiTags('Admin Permissions')
@Controller('admin/permission-sets')
export class UpdatePermissionSetPermissionsController {
  constructor(
    private readonly updatePermissionSetPermissionsUseCase: UpdatePermissionSetPermissionsUseCase,
  ) {}

  @Put(':id/permissions')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard('admin-jwt'), AdminPermissionsGuard)
  @RequireAdminPermissions('permissions.manage')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Atualizar permissões do conjunto',
    description: 'Substitui todas as permissões do conjunto',
  })
  @ApiResponse({
    status: 200,
    description: 'Permissões atualizadas com sucesso',
  })
  @ApiResponse({
    status: 403,
    description: 'Permissão insuficiente',
  })
  @ApiResponse({
    status: 404,
    description: 'Conjunto ou permissões não encontradas',
  })
  async updatePermissions(
    @Param('id') id: string,
    @Body() body: UpdatePermissionSetPermissionsDto,
  ) {
    return this.updatePermissionSetPermissionsUseCase.execute({
      permissionSetId: id,
      permissionIds: body.permissionIds,
    });
  }
}
