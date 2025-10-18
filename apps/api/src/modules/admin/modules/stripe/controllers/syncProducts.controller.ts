import {
  Controller,
  Post,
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
import { SyncProductsUseCase } from '../useCases/syncProducts.useCase';
import { AdminPermissionsGuard } from '../../permissions/guards/admin-permissions.guard';
import { RequireAdminPermissions } from '../../permissions/decorators/require-admin-permissions.decorator';

@ApiTags('Admin - Stripe')
@Controller('admin/stripe/products')
export class SyncProductsController {
  constructor(private readonly syncProductsUseCase: SyncProductsUseCase) {}

  @Post('sync')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard('admin-jwt'), AdminPermissionsGuard)
  @RequireAdminPermissions('products.manage')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Sincronizar produtos do Stripe',
    description:
      'Sincroniza produtos do Stripe com o banco de dados local. Cria produtos que existem no Stripe mas não localmente.',
  })
  @ApiResponse({
    status: 200,
    description: 'Produtos sincronizados com sucesso',
  })
  @ApiResponse({
    status: 403,
    description: 'Permissão insuficiente',
  })
  async sync() {
    return this.syncProductsUseCase.execute();
  }
}
