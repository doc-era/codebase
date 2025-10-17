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
import { UpdatePermissionSetAdminsUseCase } from '../useCases/update-permission-set-admins.useCase';
import { UpdatePermissionSetAdminsDto } from '../dtos/update-permission-set-admins.dto';
import { AdminPermissionsGuard } from '../guards/admin-permissions.guard';
import { RequireAdminPermissions } from '../decorators/require-admin-permissions.decorator';

@ApiTags('Admin Permissions')
@Controller('admin/permission-sets')
export class UpdatePermissionSetAdminsController {
  constructor(
    private readonly updatePermissionSetAdminsUseCase: UpdatePermissionSetAdminsUseCase,
  ) {}

  @Put(':id/admins')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard('admin-jwt'), AdminPermissionsGuard)
  @RequireAdminPermissions('permissions.manage')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Atualizar administradores do conjunto',
    description: 'Substitui todos os administradores associados ao conjunto',
  })
  @ApiResponse({
    status: 200,
    description: 'Administradores atualizados com sucesso',
  })
  @ApiResponse({
    status: 403,
    description: 'Permissão insuficiente',
  })
  @ApiResponse({
    status: 404,
    description: 'Conjunto ou administradores não encontrados',
  })
  async updateAdmins(
    @Param('id') id: string,
    @Body() body: UpdatePermissionSetAdminsDto,
  ) {
    return this.updatePermissionSetAdminsUseCase.execute({
      permissionSetId: id,
      adminIds: body.adminIds,
    });
  }
}
