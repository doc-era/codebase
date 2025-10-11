import {
  Controller,
  Delete,
  Param,
  UseGuards,
  Req,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { Request } from 'express';
import { DeleteProductUseCase } from '../useCases/deleteProduct.useCase';
import { DeleteProductResponseDto } from '../dtos/delete-product-response.dto';

@ApiTags('Products')
@Controller('products')
@UseGuards(AuthGuard('jwt'))
@ApiBearerAuth()
export class DeleteProductController {
  constructor(private readonly deleteProductUseCase: DeleteProductUseCase) {}

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Excluir produto',
    description:
      'Remove um produto e todos os seus arquivos associados do sistema',
  })
  @ApiParam({
    name: 'id',
    description: 'ID do produto',
    type: 'string',
    format: 'uuid',
  })
  @ApiResponse({
    status: 200,
    description: 'Produto excluído com sucesso',
    type: DeleteProductResponseDto,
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
  async deleteProduct(
    @Param('id') productId: string,
    @Req() req: Request,
  ): Promise<DeleteProductResponseDto> {
    const userId = req.user['id'];
    return this.deleteProductUseCase.execute({
      productId,
      userId,
    });
  }
}
