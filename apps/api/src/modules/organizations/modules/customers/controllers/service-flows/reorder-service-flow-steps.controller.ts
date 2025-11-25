import {
  Body,
  Controller,
  Param,
  Put,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { CustomerProductGuard } from '../../guards/customer-product.guard';
import { ReorderServiceFlowStepsDto } from '../../dto/service-flows/reorder-service-flow-steps.dto';
import { ReorderServiceFlowStepsUseCase } from '../../useCases/service-flows/reorder-service-flow-steps.useCase';

@ApiTags('Organizations - Customers - Service Flows')
@ApiBearerAuth()
@Controller('organizations/:orgId/customers/service-flows/:serviceFlowId/steps')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class ReorderServiceFlowStepsController {
  constructor(
    private readonly reorderServiceFlowStepsUseCase: ReorderServiceFlowStepsUseCase,
  ) {}

  @Put('reorder')
  @RequireOrgPermission('service-flows.update')
  @ApiOperation({ summary: 'Reordenar passos do fluxo de serviço' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('serviceFlowId') serviceFlowId: string,
    @Body() body: ReorderServiceFlowStepsDto,
    @Request() req: any,
  ) {
    return this.reorderServiceFlowStepsUseCase.execute({
      organizationId,
      serviceFlowId,
      stepIds: body.stepIds,
      updatedByUserId: req.user.id,
    });
  }
}
