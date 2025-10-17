import {
  Controller,
  Post,
  Body,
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
} from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { Reflector } from '@nestjs/core';
import { ChangeAdminPasswordUseCase } from '../useCases/change-admin-password.useCase';
import { ChangeAdminPasswordDto } from '../dtos/change-admin-password.dto';

@ApiTags('Admin Management')
@Controller('admin/admins')
export class ChangeAdminPasswordController {
  constructor(
    private readonly changeAdminPasswordUseCase: ChangeAdminPasswordUseCase,
    private readonly reflector: Reflector,
  ) {}

  @Post(':id/change-password')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard('admin-jwt'))
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Alterar senha do administrador',
    description:
      'Altera a senha de um administrador (próprio ou com permissão admins.edit)',
  })
  @ApiResponse({
    status: 200,
    description: 'Senha alterada com sucesso',
  })
  @ApiResponse({
    status: 400,
    description: 'Senhas não coincidem',
  })
  @ApiResponse({
    status: 403,
    description: 'Permissão insuficiente',
  })
  @ApiResponse({
    status: 404,
    description: 'Administrador não encontrado',
  })
  async changePassword(
    @Param('id') id: string,
    @Body() body: ChangeAdminPasswordDto,
    @Request() req: any,
  ) {
    // Check if user has edit permission (for changing others' passwords)
    // For simplicity, we'll pass a flag and let the use case handle authorization
    const hasEditPermission =
      req.user.permissions?.includes('admins.edit') || false;

    return this.changeAdminPasswordUseCase.execute({
      id,
      newPassword: body.newPassword,
      confirmPassword: body.confirmPassword,
      currentAdminId: req.user.id,
      hasEditPermission,
    });
  }
}
