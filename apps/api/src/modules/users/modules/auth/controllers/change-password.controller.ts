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
import { ChangePasswordUseCase } from '../useCases/change-password.useCase';
import { ChangePasswordDto } from '../dtos/change-password.dto';

@ApiTags('Authentication')
@Controller('auth/change-password')
export class ChangePasswordController {
  constructor(private readonly changePasswordUseCase: ChangePasswordUseCase) {}

  @Patch()
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard('jwt'))
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Alterar senha do usuário',
    description: 'Permite ao usuário autenticado alterar sua senha',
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
    description: 'Usuário não encontrado',
  })
  async changePassword(@Request() req: any, @Body() body: ChangePasswordDto) {
    return this.changePasswordUseCase.execute({
      userId: req.user.id,
      ...body,
    });
  }
}
