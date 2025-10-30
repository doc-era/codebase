import {
  Body,
  Controller,
  Param,
  Put,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { WorkflowsProductGuard } from '../../../../guards/workflows-product.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { UpdateRoleUseCase } from '../../useCases/roles/update-role.useCase';
import { UpdateRoleDto } from '../../dto/roles/update-role.dto';

@ApiTags('Organizations - Workflows - Roles')
@ApiBearerAuth()
@Controller('organizations/:orgId/roles')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, WorkflowsProductGuard)
export class UpdateRoleController {
  constructor(private readonly updateRoleUseCase: UpdateRoleUseCase) {}

  @Put(':roleId')
  @HttpCode(HttpStatus.OK)
  @RequireOrgPermission('roles.update')
  @ApiOperation({
    summary: 'Atualizar cargo organizacional',
    description:
      'Atualiza um cargo personalizado. Cargos do sistema não podem ser editados.',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('roleId') roleId: string,
    @Body() body: UpdateRoleDto,
  ) {
    return this.updateRoleUseCase.execute({
      organizationId,
      roleId,
      ...body,
    });
  }
}
