import { Controller, Get, Param, UseGuards, Req } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { Request } from 'express';
import { GetProductByIdUseCase } from '../useCases/getProductById.useCase';
import { GetProductResponseDto } from '../dtos/get-product-response.dto';

@ApiTags('Products')
@Controller('products')
@UseGuards(AuthGuard('jwt'))
@ApiBearerAuth()
export class GetProductByIdController {
  constructor(private readonly getProductByIdUseCase: GetProductByIdUseCase) {}

  @Get(':id')
  @ApiOperation({
    summary: 'Obter produto por ID',
    description:
      'Retorna os detalhes completos de um produto específico do usuário autenticado',
  })
  @ApiParam({
    name: 'id',
    description: 'ID do produto',
    type: 'string',
    format: 'uuid',
  })
  @ApiResponse({
    status: 200,
    description: 'Produto encontrado com sucesso',
    type: GetProductResponseDto,
  })
  @ApiResponse({
    status: 401,
    description: 'Não autorizado - token JWT inválido ou ausente',
  })
  @ApiResponse({
    status: 403,
    description: 'Acesso negado - produto não pertence ao usuário',
  })
  @ApiResponse({
    status: 404,
    description: 'Produto não encontrado',
  })
  async getProductById(
    @Param('id') productId: string,
    @Req() req: Request,
  ): Promise<GetProductResponseDto> {
    const userId = req.user['id'];
    return this.getProductByIdUseCase.execute({
      productId,
      userId,
    });
  }
}
