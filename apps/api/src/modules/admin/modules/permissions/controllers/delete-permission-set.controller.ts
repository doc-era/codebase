import {
  Controller,
  Delete,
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
import { DeletePermissionSetUseCase } from '../useCases/delete-permission-set.useCase';
import { AdminPermissionsGuard } from '../guards/admin-permissions.guard';
import { RequireAdminPermissions } from '../decorators/require-admin-permissions.decorator';

@ApiTags('Admin Permissions')
@Controller('admin/permission-sets')
export class DeletePermissionSetController {
  constructor(
    private readonly deletePermissionSetUseCase: DeletePermissionSetUseCase,
  ) {}

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard('admin-jwt'), AdminPermissionsGuard)
  @RequireAdminPermissions('permissions.manage')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Excluir conjunto de permissões',
    description: 'Soft delete de um conjunto de permissões',
  })
  @ApiResponse({
    status: 200,
    description: 'Conjunto excluído com sucesso',
  })
  @ApiResponse({
    status: 403,
    description: 'Permissão insuficiente',
  })
  @ApiResponse({
    status: 404,
    description: 'Conjunto não encontrado',
  })
  async delete(@Param('id') id: string) {
    return this.deletePermissionSetUseCase.execute({ id });
  }
}
