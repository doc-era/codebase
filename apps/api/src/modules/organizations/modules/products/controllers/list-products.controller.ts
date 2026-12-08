import {
  Controller,
  Get,
  Query,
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
import { ListProductsUseCase } from '../useCases/list-products.useCase';
import { ListProductsQueryDto } from '../dto/list-products-query.dto';

@ApiTags('Organizations - Products')
@Controller('organizations/:orgId/products')
export class ListProductsController {
  constructor(private readonly listProductsUseCase: ListProductsUseCase) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard('jwt'), OrganizationPermissionsGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Listar produtos disponíveis',
    description: 'Lista todos os produtos disponíveis para aquisição',
  })
  @ApiResponse({
    status: 200,
    description: 'Produtos listados com sucesso',
  })
  @ApiResponse({
    status: 401,
    description: 'Não autorizado',
  })
  async list(
    @Param('orgId') organizationId: string,
    @Query() query: ListProductsQueryDto,
  ) {
    return this.listProductsUseCase.execute({
      organizationId,
      page: query.page || 1,
      limit: query.limit || 10,
      search: query.search,
    });
  }
}
