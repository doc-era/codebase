import { locales } from '@doc-era/i18n';
import {
  Controller,
  Get,
  Patch,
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
import { ProfileUseCase } from '../useCases/profile.useCase';
import { UpdateProfileUseCase } from '../useCases/update-profile.useCase';
import { UpdateProfileDto } from '../dtos/update-profile.dto';

@ApiTags('Authentication')
@Controller('auth/profile')
export class ProfileController {
  constructor(
    private readonly profileUseCase: ProfileUseCase,
    private readonly updateProfileUseCase: UpdateProfileUseCase,
  ) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Obter perfil do usuário autenticado',
    description: 'Retorna os dados do perfil do usuário logado',
  })
  @ApiResponse({
    status: 200,
    description: 'Perfil retornado com sucesso',
    schema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        email: { type: 'string' },
        firstName: { type: 'string' },
        lastName: { type: 'string' },
        phone: { type: 'string', nullable: true },
        cpf: { type: 'string', nullable: true },
        isActive: { type: 'boolean' },
        language: { type: 'string', enum: [...locales] },
        lastLoginAt: { type: 'string', format: 'date-time', nullable: true },
        createdAt: { type: 'string', format: 'date-time' },
        updatedAt: { type: 'string', format: 'date-time' },
      },
    },
  })
  @ApiResponse({
    status: 401,
    description: 'Não autorizado - token inválido ou expirado',
  })
  @ApiResponse({
    status: 404,
    description: 'Usuário não encontrado',
  })
  async getProfile(@Request() req: any) {
    return this.profileUseCase.execute({
      userId: req.user.id,
    });
  }

  @Patch()
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Atualizar perfil do usuário',
    description:
      'Atualiza informações básicas do perfil do usuário autenticado',
  })
  @ApiResponse({
    status: 200,
    description: 'Perfil atualizado com sucesso',
    schema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        email: { type: 'string' },
        firstName: { type: 'string' },
        lastName: { type: 'string' },
        phone: { type: 'string', nullable: true },
        cpf: { type: 'string', nullable: true },
        isActive: { type: 'boolean' },
        language: { type: 'string', enum: [...locales] },
        updatedAt: { type: 'string', format: 'date-time' },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Requisição inválida - erro de validação',
  })
  @ApiResponse({
    status: 401,
    description: 'Não autorizado - token inválido ou expirado',
  })
  @ApiResponse({
    status: 404,
    description: 'Usuário não encontrado',
  })
  @ApiResponse({
    status: 409,
    description: 'Conflito - telefone ou CPF já está em uso',
  })
  async updateProfile(@Request() req: any, @Body() body: UpdateProfileDto) {
    return this.updateProfileUseCase.execute({
      userId: req.user.id,
      ...body,
    });
  }
}
