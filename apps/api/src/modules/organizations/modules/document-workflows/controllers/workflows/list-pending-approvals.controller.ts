import {
  Controller,
  Param,
  Get,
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
import { CurrentMember } from '../../../../decorators/current-member.decorator';
import { ListWorkflowsQueryDto } from '../../dto/workflows/list-workflows-query.dto';
import { ListPendingApprovalsUseCase } from '../../useCases/actions/list-pending-approvals.useCase';
import OrganizationMember from '../../../../../../database/models/organization-member.model';

@ApiTags('Organizations - Workflows - Approvals')
@ApiBearerAuth()
@Controller('organizations/:orgId/approval-workflows')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, WorkflowsProductGuard)
export class ListPendingApprovalsController {
  constructor(
    private readonly listPendingApprovalsUseCase: ListPendingApprovalsUseCase,
  ) {}

  @Get('pending')
  @HttpCode(HttpStatus.OK)
  @RequireOrgPermission('workflows.read')
  @ApiOperation({
    summary: 'Listar aprovações pendentes do usuário',
    description:
      'Lista todos os workflows que possuem etapas pendentes onde o usuário tem permissão para aprovar.',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Query() query: ListWorkflowsQueryDto,
    @CurrentMember() member: OrganizationMember,
  ) {
    return this.listPendingApprovalsUseCase.execute({
      organizationId,
      memberId: member.id,
      page: query.page,
      limit: query.limit,
    });
  }
}
