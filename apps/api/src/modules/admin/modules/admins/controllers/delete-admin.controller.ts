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
} from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { DeleteAdminUseCase } from '../useCases/delete-admin.useCase';
import { AdminPermissionsGuard } from '../../permissions/guards/admin-permissions.guard';
import { RequireAdminPermissions } from '../../permissions/decorators/require-admin-permissions.decorator';

@ApiTags('Admin Management')
@Controller('admin/admins')
export class DeleteAdminController {
  constructor(private readonly deleteAdminUseCase: DeleteAdminUseCase) {}

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard('admin-jwt'), AdminPermissionsGuard)
  @RequireAdminPermissions('admins.delete')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Excluir administrador',
    description: 'Soft delete de um administrador',
  })
  @ApiResponse({
    status: 200,
    description: 'Administrador excluído com sucesso',
  })
  @ApiResponse({
    status: 400,
    description: 'Não é possível excluir a si mesmo',
  })
  @ApiResponse({
    status: 403,
    description: 'Permissão insuficiente',
  })
  @ApiResponse({
    status: 404,
    description: 'Administrador não encontrado',
  })
  async delete(@Param('id') id: string, @Request() req: any) {
    return this.deleteAdminUseCase.execute({
      id,
      currentAdminId: req.user.id,
    });
  }
}
