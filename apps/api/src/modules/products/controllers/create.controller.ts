import {
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  UseGuards,
  Req,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { Request } from 'express';
import { CreateProductUseCase } from '../useCases/create.useCase';
import { CreateProductDto } from '../dtos/create-product.dto';

@ApiTags('Products')
@Controller('products')
@UseGuards(AuthGuard('jwt'))
@ApiBearerAuth()
export class CreateProductController {
  constructor(private readonly createProductUseCase: CreateProductUseCase) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Criar produto a partir da URL do Shopee',
    description:
      'Extrai informações de um produto do Shopee através da URL e cria no sistema',
  })
  @ApiResponse({
    status: 201,
    description: 'Produto criado com sucesso',
    schema: {
      type: 'object',
      properties: {
        itemId: { type: 'string', description: 'ID do produto no Shopee' },
        productData: {
          type: 'object',
          description: 'Dados do produto extraídos do Shopee',
        },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description:
      'Requisição inválida - URL inválida ou itemId não pode ser extraído',
  })
  @ApiResponse({
    status: 401,
    description: 'Não autorizado - token JWT inválido ou ausente',
  })
  @ApiResponse({
    status: 404,
    description: 'Produto não encontrado no Shopee',
  })
  async create(@Body() body: CreateProductDto, @Req() req: Request) {
    const userId = req.user['id'];
    return this.createProductUseCase.execute({
      userId,
      shopeeUrl: body.shopeeUrl,
    });
  }
}
