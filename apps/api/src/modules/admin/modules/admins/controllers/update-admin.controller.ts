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
import { UpdateAdminUseCase } from '../useCases/update-admin.useCase';
import { UpdateAdminDto } from '../dtos/update-admin.dto';
import { AdminPermissionsGuard } from '../../permissions/guards/admin-permissions.guard';
import { RequireAdminPermissions } from '../../permissions/decorators/require-admin-permissions.decorator';

@ApiTags('Admin Management')
@Controller('admin/admins')
export class UpdateAdminController {
  constructor(private readonly updateAdminUseCase: UpdateAdminUseCase) {}

  @Patch(':id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard('admin-jwt'), AdminPermissionsGuard)
  @RequireAdminPermissions('admins.edit')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Atualizar administrador',
    description: 'Atualiza informações de um administrador',
  })
  @ApiResponse({
    status: 200,
    description: 'Administrador atualizado com sucesso',
  })
  @ApiResponse({
    status: 403,
    description: 'Permissão insuficiente',
  })
  @ApiResponse({
    status: 404,
    description: 'Administrador não encontrado',
  })
  @ApiResponse({
    status: 409,
    description: 'Email já está em uso',
  })
  async update(@Param('id') id: string, @Body() body: UpdateAdminDto) {
    return this.updateAdminUseCase.execute({ id, ...body });
  }
}
