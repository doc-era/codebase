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
import { GetProductUseCase } from '../useCases/get-product.useCase';
import { AdminPermissionsGuard } from '../../permissions/guards/admin-permissions.guard';
import { RequireAdminPermissions } from '../../permissions/decorators/require-admin-permissions.decorator';

@ApiTags('Admin - Products')
@Controller('admin/products')
export class GetProductController {
  constructor(private readonly getProductUseCase: GetProductUseCase) {}

  @Get(':id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard('admin-jwt'), AdminPermissionsGuard)
  @RequireAdminPermissions('products.manage')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Obter produto por ID',
    description: 'Retorna os detalhes de um produto específico',
  })
  @ApiResponse({
    status: 200,
    description: 'Produto encontrado',
  })
  @ApiResponse({
    status: 403,
    description: 'Permissão insuficiente',
  })
  @ApiResponse({
    status: 404,
    description: 'Produto não encontrado',
  })
  async get(@Param('id') id: string) {
    return this.getProductUseCase.execute({ productId: id });
  }
}
