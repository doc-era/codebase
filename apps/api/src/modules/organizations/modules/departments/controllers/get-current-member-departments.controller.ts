import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { GetUser } from '../../../../users/modules/auth/decorators/get-user.decorator';
import { GetCurrentMemberDepartmentsUseCase } from '../useCases/get-current-member-departments.useCase';

@ApiTags('Organizations - Departments')
@ApiBearerAuth()
@Controller('organizations/:orgId/members/me/departments')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class GetCurrentMemberDepartmentsController {
  constructor(
    private readonly getCurrentMemberDepartmentsUseCase: GetCurrentMemberDepartmentsUseCase,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Obter departamentos do membro atual',
    description:
      'Retorna a lista de departamentos aos quais o usuário autenticado pertence',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @GetUser('id') userId: string,
  ) {
    return this.getCurrentMemberDepartmentsUseCase.execute({
      organizationId,
      userId,
    });
  }
}
