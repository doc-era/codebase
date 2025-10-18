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
import { ListProductsUseCase } from '../useCases/list-products.useCase';
import { ListProductsQueryDto } from '../dto/list-products-query.dto';
import { AdminPermissionsGuard } from '../../permissions/guards/admin-permissions.guard';
import { RequireAdminPermissions } from '../../permissions/decorators/require-admin-permissions.decorator';

@ApiTags('Admin - Products')
@Controller('admin/products')
export class ListProductsController {
  constructor(private readonly listProductsUseCase: ListProductsUseCase) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard('admin-jwt'), AdminPermissionsGuard)
  @RequireAdminPermissions('products.manage')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Listar produtos',
    description: 'Lista todos os produtos com paginação e filtros',
  })
  @ApiResponse({
    status: 200,
    description: 'Produtos listados com sucesso',
  })
  @ApiResponse({
    status: 403,
    description: 'Permissão insuficiente',
  })
  async list(@Query() query: ListProductsQueryDto) {
    return this.listProductsUseCase.execute({
      page: query.page || 1,
      limit: query.limit || 10,
      search: query.search,
      isAvailable: query.isAvailable,
    });
  }
}
