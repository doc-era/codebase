import {
  Controller,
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
import { ChangeAdminPasswordUseCase } from '../useCases/change-password.useCase';
import { ChangeOwnPasswordDto } from '../dtos/change-password.dto';

@ApiTags('Admin Authentication')
@Controller('admin/auth/change-password')
export class ChangePasswordController {
  constructor(
    private readonly changeAdminPasswordUseCase: ChangeAdminPasswordUseCase,
  ) {}

  @Patch()
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard('admin-jwt'))
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Alterar senha do administrador',
    description: 'Permite ao administrador autenticado alterar sua senha',
  })
  @ApiResponse({
    status: 200,
    description: 'Senha alterada com sucesso',
    schema: {
      type: 'object',
      properties: {
        message: { type: 'string' },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description:
      'Requisição inválida - senha atual incorreta ou nova senha inválida',
  })
  @ApiResponse({
    status: 401,
    description: 'Não autorizado - token inválido ou expirado',
  })
  @ApiResponse({
    status: 404,
    description: 'Administrador não encontrado',
  })
  async changePassword(
    @Request() req: any,
    @Body() body: ChangeOwnPasswordDto,
  ) {
    return this.changeAdminPasswordUseCase.execute({
      adminId: req.user.id,
      ...body,
    });
  }
}
