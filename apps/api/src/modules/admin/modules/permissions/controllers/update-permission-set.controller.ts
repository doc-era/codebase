import {
  Controller,
  Patch,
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
import { UpdatePermissionSetUseCase } from '../useCases/update-permission-set.useCase';
import { UpdatePermissionSetDto } from '../dtos/update-permission-set.dto';
import { AdminPermissionsGuard } from '../guards/admin-permissions.guard';
import { RequireAdminPermissions } from '../decorators/require-admin-permissions.decorator';

@ApiTags('Admin Permissions')
@Controller('admin/permission-sets')
export class UpdatePermissionSetController {
  constructor(
    private readonly updatePermissionSetUseCase: UpdatePermissionSetUseCase,
  ) {}

  @Patch(':id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard('admin-jwt'), AdminPermissionsGuard)
  @RequireAdminPermissions('permissions.manage')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Atualizar conjunto de permissões',
    description: 'Atualiza informações básicas do conjunto',
  })
  @ApiResponse({
    status: 200,
    description: 'Conjunto atualizado com sucesso',
  })
  @ApiResponse({
    status: 403,
    description: 'Permissão insuficiente',
  })
  @ApiResponse({
    status: 404,
    description: 'Conjunto não encontrado',
  })
  async update(@Param('id') id: string, @Body() body: UpdatePermissionSetDto) {
    return this.updatePermissionSetUseCase.execute({ id, ...body });
  }
}
