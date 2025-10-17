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
import { CreateAdminUseCase } from '../useCases/create-admin.useCase';
import { CreateAdminDto } from '../dtos/create-admin.dto';
import { AdminPermissionsGuard } from '../../permissions/guards/admin-permissions.guard';
import { RequireAdminPermissions } from '../../permissions/decorators/require-admin-permissions.decorator';

@ApiTags('Admin Management')
@Controller('admin/admins')
export class CreateAdminController {
  constructor(private readonly createAdminUseCase: CreateAdminUseCase) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(AuthGuard('admin-jwt'), AdminPermissionsGuard)
  @RequireAdminPermissions('admins.create')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Criar novo administrador',
    description: 'Cria um novo administrador no sistema',
  })
  @ApiResponse({
    status: 201,
    description: 'Administrador criado com sucesso',
  })
  @ApiResponse({
    status: 403,
    description: 'Permissão insuficiente',
  })
  @ApiResponse({
    status: 409,
    description: 'Email já está em uso',
  })
  async create(@Body() body: CreateAdminDto) {
    return this.createAdminUseCase.execute(body);
  }
}
