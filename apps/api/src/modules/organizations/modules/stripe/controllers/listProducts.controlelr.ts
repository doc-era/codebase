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
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { ListAvailableProductsUseCase } from '../useCases/listAvailableProducts.useCase';

@ApiTags('Organizations - Stripe Products')
@Controller('organizations/:orgId/stripe/products')
export class ListProductsController {
  constructor(
    private readonly listAvailableProductsUseCase: ListAvailableProductsUseCase,
  ) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard('jwt'), OrganizationPermissionsGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Listar produtos disponíveis do Stripe',
    description:
      'Lista todos os produtos disponíveis com informações de preço do Stripe',
  })
  @ApiResponse({
    status: 200,
    description: 'Produtos listados com sucesso',
  })
  @ApiResponse({
    status: 401,
    description: 'Não autorizado',
  })
  async list(@Param('orgId') organizationId: string) {
    return this.listAvailableProductsUseCase.execute({ organizationId });
  }
}
