import {
  Controller,
  Post,
  Body,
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
} from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { CreateShopeeCredentialUseCase } from '../useCases/createShopeeCredential.useCase';
import { CreateShopeeCredentialDto } from '../dtos/create-shopee-credential.dto';

@ApiTags('Shopee Credentials')
@Controller('shopee/credentials')
@UseGuards(AuthGuard('jwt'))
@ApiBearerAuth()
export class CreateShopeeCredentialController {
  constructor(
    private readonly createShopeeCredentialUseCase: CreateShopeeCredentialUseCase,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Criar credenciais do Shopee para o usuário' })
  @ApiResponse({
    status: 201,
    description: 'Credenciais do Shopee criadas com sucesso',
    schema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        userId: { type: 'string' },
        appId: { type: 'string' },
        createdAt: { type: 'string', format: 'date-time' },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Requisição inválida - erro de validação',
  })
  @ApiResponse({
    status: 409,
    description: 'Conflito - usuário já possui credenciais do Shopee',
  })
  @ApiResponse({
    status: 401,
    description: 'Não autorizado - token JWT inválido',
  })
  async create(@Body() body: CreateShopeeCredentialDto, @Request() req: any) {
    const userId = req.user.id;
    return this.createShopeeCredentialUseCase.execute({
      userId,
      appId: body.appId,
      appSecret: body.appSecret,
    });
  }
}
