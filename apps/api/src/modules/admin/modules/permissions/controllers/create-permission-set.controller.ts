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
import { CreatePermissionSetUseCase } from '../useCases/create-permission-set.useCase';
import { CreatePermissionSetDto } from '../dtos/create-permission-set.dto';
import { AdminPermissionsGuard } from '../guards/admin-permissions.guard';
import { RequireAdminPermissions } from '../decorators/require-admin-permissions.decorator';

@ApiTags('Admin Permissions')
@Controller('admin/permission-sets')
export class CreatePermissionSetController {
  constructor(
    private readonly createPermissionSetUseCase: CreatePermissionSetUseCase,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(AuthGuard('admin-jwt'), AdminPermissionsGuard)
  @RequireAdminPermissions('permissions.manage')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Criar novo conjunto de permissões',
    description:
      'Cria um novo conjunto de permissões (sem permissões inicialmente)',
  })
  @ApiResponse({
    status: 201,
    description: 'Conjunto criado com sucesso',
  })
  @ApiResponse({
    status: 403,
    description: 'Permissão insuficiente',
  })
  @ApiResponse({
    status: 409,
    description: 'Nome já existe',
  })
  async create(@Body() body: CreatePermissionSetDto) {
    return this.createPermissionSetUseCase.execute(body);
  }
}
