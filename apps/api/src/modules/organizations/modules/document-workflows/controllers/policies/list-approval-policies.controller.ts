import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { WorkflowsProductGuard } from '../../../../guards/workflows-product.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { ListApprovalPoliciesUseCase } from '../../useCases/policies/list-approval-policies.useCase';
import { ListApprovalPoliciesQueryDto } from '../../dto/policies/list-approval-policies-query.dto';

@ApiTags('Organizations - Workflows - Approval Policies')
@ApiBearerAuth()
@Controller('organizations/:orgId/approval-policies')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, WorkflowsProductGuard)
export class ListApprovalPoliciesController {
  constructor(
    private readonly listApprovalPoliciesUseCase: ListApprovalPoliciesUseCase,
  ) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  @RequireOrgPermission('workflows.read')
  @ApiOperation({
    summary: 'Listar políticas de aprovação',
    description:
      'Lista todas as políticas de aprovação da organização com paginação e filtros.',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Query() query: ListApprovalPoliciesQueryDto,
  ) {
    return this.listApprovalPoliciesUseCase.execute({
      organizationId,
      page: query.page,
      limit: query.limit,
      search: query.search,
      isActive: query.isActive,
    });
  }
}
