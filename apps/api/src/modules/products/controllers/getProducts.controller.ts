import { Controller, Get, Query, UseGuards, Req } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { Request } from 'express';
import { GetProductsUseCase } from '../useCases/getProducts.useCase';
import { GetProductsQueryDto } from '../dtos/get-products-query.dto';
import { GetProductsResponseDto } from '../dtos/get-products-response.dto';

@ApiTags('Products')
@Controller('products')
@UseGuards(AuthGuard('jwt'))
@ApiBearerAuth()
export class GetProductsController {
  constructor(private readonly getProductsUseCase: GetProductsUseCase) {}

  @Get()
  @ApiOperation({
    summary: 'Listar produtos do usuário',
    description:
      'Retorna uma lista paginada dos produtos do usuário autenticado',
  })
  @ApiResponse({
    status: 200,
    description: 'Lista de produtos retornada com sucesso',
    type: GetProductsResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Não autorizado - token JWT inválido ou ausente',
  })
  async getProducts(
    @Query() query: GetProductsQueryDto,
    @Req() req: Request,
  ): Promise<GetProductsResponseDto> {
    const userId = req.user['id'];
    return this.getProductsUseCase.execute({
      userId,
      limit: query.limit,
      offset: query.offset,
      orderBy: query.orderBy,
      orderDirection: query.orderDirection,
    });
  }
}
