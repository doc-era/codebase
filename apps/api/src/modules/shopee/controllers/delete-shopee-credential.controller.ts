import {
  Controller,
  Delete,
  Param,
  HttpCode,
  HttpStatus,
  UseGuards,
  Request,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { DeleteShopeeCredentialUseCase } from '../useCases/deleteShopeeCredential.useCase';

@ApiTags('Shopee Credentials')
@Controller('shopee/credentials')
@UseGuards(AuthGuard('jwt'))
@ApiBearerAuth()
export class DeleteShopeeCredentialController {
  constructor(
    private readonly deleteShopeeCredentialUseCase: DeleteShopeeCredentialUseCase,
  ) {}

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Deletar credenciais do Shopee do usuário' })
  @ApiParam({
    name: 'id',
    description: 'ID das credenciais do Shopee',
    example: '123e4567-e89b-12d3-a456-426614174000',
  })
  @ApiResponse({
    status: 204,
    description: 'Credenciais do Shopee removidas com sucesso',
  })
  @ApiResponse({
    status: 400,
    description: 'Requisição inválida - ID inválido',
  })
  @ApiResponse({
    status: 404,
    description: 'Credenciais não encontradas ou não pertencem ao usuário',
  })
  @ApiResponse({
    status: 401,
    description: 'Não autorizado - token JWT inválido',
  })
  async delete(@Param('id') id: string, @Request() req: any) {
    const userId = req.user.id;
    return this.deleteShopeeCredentialUseCase.execute({
      id,
      userId,
    });
  }
}
