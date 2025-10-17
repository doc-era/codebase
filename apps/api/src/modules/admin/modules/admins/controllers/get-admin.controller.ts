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
import { GetAdminUseCase } from '../useCases/get-admin.useCase';
import { AdminPermissionsGuard } from '../../permissions/guards/admin-permissions.guard';
import { RequireAdminPermissions } from '../../permissions/decorators/require-admin-permissions.decorator';

@ApiTags('Admin Management')
@Controller('admin/admins')
export class GetAdminController {
  constructor(private readonly getAdminUseCase: GetAdminUseCase) {}

  @Get(':id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard('admin-jwt'), AdminPermissionsGuard)
  @RequireAdminPermissions('admins.view')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Obter administrador',
    description: 'Retorna detalhes completos de um administrador',
  })
  @ApiResponse({
    status: 200,
    description: 'Administrador retornado com sucesso',
  })
  @ApiResponse({
    status: 403,
    description: 'Permissão insuficiente',
  })
  @ApiResponse({
    status: 404,
    description: 'Administrador não encontrado',
  })
  async get(@Param('id') id: string) {
    return this.getAdminUseCase.execute({ id });
  }
}
