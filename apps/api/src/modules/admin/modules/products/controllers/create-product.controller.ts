import {
  Controller,
  Post,
  Body,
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
import { CreateProductUseCase } from '../useCases/create-product.useCase';
import { CreateProductDto } from '../dto/create-product.dto';
import { AdminPermissionsGuard } from '../../permissions/guards/admin-permissions.guard';
import { RequireAdminPermissions } from '../../permissions/decorators/require-admin-permissions.decorator';

@ApiTags('Admin - Products')
@Controller('admin/products')
export class CreateProductController {
  constructor(private readonly createProductUseCase: CreateProductUseCase) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(AuthGuard('admin-jwt'), AdminPermissionsGuard)
  @RequireAdminPermissions('products.manage')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Criar novo produto',
    description: 'Cria um novo produto no sistema',
  })
  @ApiResponse({
    status: 201,
    description: 'Produto criado com sucesso',
  })
  @ApiResponse({
    status: 403,
    description: 'Permissão insuficiente',
  })
  @ApiResponse({
    status: 409,
    description: 'Slug já está em uso',
  })
  async create(@Body() body: CreateProductDto) {
    return this.createProductUseCase.execute(body);
  }
}
