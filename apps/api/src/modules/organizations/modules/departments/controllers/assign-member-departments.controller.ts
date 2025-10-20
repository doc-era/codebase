import { Body, Controller, Param, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../decorators/require-org-permission.decorator';
import { AssignMemberDepartmentsDto } from '../dto/assign-member-departments.dto';
import { AssignMemberDepartmentsUseCase } from '../useCases/assign-member-departments.useCase';

@ApiTags('Organizations - Departments')
@ApiBearerAuth()
@Controller('organizations/:orgId/departments/members')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class AssignMemberDepartmentsController {
  constructor(
    private readonly assignMemberDepartmentsUseCase: AssignMemberDepartmentsUseCase,
  ) {}

  @Put(':memberId')
  @RequireOrgPermission('departments.manage')
  @ApiOperation({ summary: 'Atribuir departamentos a um membro' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('memberId') memberId: string,
    @Body() body: AssignMemberDepartmentsDto,
  ) {
    return this.assignMemberDepartmentsUseCase.execute({
      organizationId,
      memberId,
      departmentIds: body.departmentIds,
    });
  }
}



