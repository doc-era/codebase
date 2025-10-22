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
import { UpdateAdminProfileUseCase } from '../useCases/update-profile.useCase';
import { UpdateAdminProfileDto } from '../dtos/update-profile.dto';

@ApiTags('Admin Authentication')
@Controller('admin/auth/profile')
export class ProfileController {
  constructor(
    private readonly profileUseCase: ProfileUseCase,
    private readonly updateAdminProfileUseCase: UpdateAdminProfileUseCase,
  ) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard('admin-jwt'))
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Obter perfil do administrador autenticado',
    description: 'Retorna os dados do perfil do administrador logado',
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
        isActive: { type: 'boolean' },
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
    description: 'Administrador não encontrado',
  })
  async getProfile(@Request() req: any) {
    return this.profileUseCase.execute({
      adminId: req.user.id,
    });
  }

  @Patch()
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard('admin-jwt'))
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Atualizar perfil do administrador',
    description:
      'Atualiza informações básicas do perfil do administrador autenticado',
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
        isActive: { type: 'boolean' },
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
    description: 'Administrador não encontrado',
  })
  @ApiResponse({
    status: 409,
    description: 'Conflito - email já está em uso',
  })
  async updateProfile(
    @Request() req: any,
    @Body() body: UpdateAdminProfileDto,
  ) {
    return this.updateAdminProfileUseCase.execute({
      adminId: req.user.id,
      ...body,
    });
  }
}
