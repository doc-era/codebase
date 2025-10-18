import { Body, Controller, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../decorators/require-org-permission.decorator';
import { CreateDepartmentDto } from '../dto/create-department.dto';
import { CreateDepartmentUseCase } from '../useCases/create-department.useCase';

@ApiTags('Organizations - Departments')
@ApiBearerAuth()
@Controller('organizations/:orgId/departments')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class CreateDepartmentController {
  constructor(
    private readonly createDepartmentUseCase: CreateDepartmentUseCase,
  ) {}

  @Post()
  @RequireOrgPermission('departments.manage')
  @ApiOperation({ summary: 'Criar um novo departamento' })
  async handle(
    @Param('orgId') organizationId: string,
    @Body() body: CreateDepartmentDto,
  ) {
    return this.createDepartmentUseCase.execute({
      organizationId,
      name: body.name,
      description: body.description,
    });
  }
}



