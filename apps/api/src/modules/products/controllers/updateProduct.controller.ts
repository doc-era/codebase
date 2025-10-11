import {
  Controller,
  Patch,
  Param,
  Body,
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
import { UpdateProductUseCase } from '../useCases/updateProduct.useCase';
import { UpdateProductDto } from '../dtos/update-product.dto';

@ApiTags('Products')
@Controller('products')
@UseGuards(AuthGuard('jwt'))
@ApiBearerAuth()
export class UpdateProductController {
  constructor(private readonly updateProductUseCase: UpdateProductUseCase) {}

  @Patch(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Atualizar nome do produto',
    description: 'Permite ao usuário atualizar o nome de um produto',
  })
  @ApiParam({
    name: 'id',
    description: 'ID do produto',
    type: 'string',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Produto atualizado com sucesso',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Produto não encontrado',
  })
  @ApiResponse({
    status: HttpStatus.FORBIDDEN,
    description: 'Usuário não tem permissão para atualizar este produto',
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'Não autorizado - token JWT inválido ou ausente',
  })
  async update(
    @Param('id') productId: string,
    @Body() body: UpdateProductDto,
    @Req() req: Request,
  ) {
    const userId = req.user['id'];
    return this.updateProductUseCase.execute({
      productId,
      userId,
      productName: body.productName,
    });
  }
}
