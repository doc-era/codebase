import {
  Body,
  Controller,
  Param,
  Post,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { WorkflowsProductGuard } from '../../../../guards/workflows-product.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { CreateRoleUseCase } from '../../useCases/roles/create-role.useCase';
import { CreateRoleDto } from '../../dto/roles/create-role.dto';

@ApiTags('Organizations - Workflows - Roles')
@ApiBearerAuth()
@Controller('organizations/:orgId/roles')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, WorkflowsProductGuard)
export class CreateRoleController {
  constructor(private readonly createRoleUseCase: CreateRoleUseCase) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequireOrgPermission('roles.create')
  @ApiOperation({
    summary: 'Criar cargo organizacional personalizado',
    description:
      'Cria um novo cargo personalizado na organização. Cargos do sistema não podem ser criados.',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Body() body: CreateRoleDto,
  ) {
    return this.createRoleUseCase.execute({
      organizationId,
      name: body.name,
      description: body.description,
    });
  }
}
