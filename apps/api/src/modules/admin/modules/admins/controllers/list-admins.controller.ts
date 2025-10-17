import {
  Controller,
  Get,
  Query,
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
import { ListAdminsUseCase } from '../useCases/list-admins.useCase';
import { ListAdminsQueryDto } from '../dtos/list-admins-query.dto';
import { AdminPermissionsGuard } from '../../permissions/guards/admin-permissions.guard';
import { RequireAdminPermissions } from '../../permissions/decorators/require-admin-permissions.decorator';

@ApiTags('Admin Management')
@Controller('admin/admins')
export class ListAdminsController {
  constructor(private readonly listAdminsUseCase: ListAdminsUseCase) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard('admin-jwt'), AdminPermissionsGuard)
  @RequireAdminPermissions('admins.view')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Listar administradores',
    description: 'Lista administradores com paginação, filtros e ordenação',
  })
  @ApiResponse({
    status: 200,
    description: 'Lista de administradores retornada com sucesso',
  })
  @ApiResponse({
    status: 403,
    description: 'Permissão insuficiente',
  })
  async list(@Query() query: ListAdminsQueryDto) {
    console.log('AAAAAA');
    return this.listAdminsUseCase.execute(query);
  }
}
