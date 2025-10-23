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
import { ListOrganizationsUseCase } from '../useCases/list-organizations.useCase';
import { ListOrganizationsQueryDto } from '../dtos/list-organizations-query.dto';
import { AdminPermissionsGuard } from '../../permissions/guards/admin-permissions.guard';
import { RequireAdminPermissions } from '../../permissions/decorators/require-admin-permissions.decorator';

@ApiTags('Admin Management')
@Controller('admin/organizations')
export class ListOrganizationsController {
  constructor(
    private readonly listOrganizationsUseCase: ListOrganizationsUseCase,
  ) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard('admin-jwt'), AdminPermissionsGuard)
  @RequireAdminPermissions('organizations.view')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Listar organizações',
    description: 'Lista organizações com paginação, filtros e ordenação',
  })
  @ApiResponse({
    status: 200,
    description: 'Lista de organizações retornada com sucesso',
  })
  @ApiResponse({
    status: 403,
    description: 'Permissão insuficiente',
  })
  async list(@Query() query: ListOrganizationsQueryDto) {
    return this.listOrganizationsUseCase.execute(query);
  }
}
