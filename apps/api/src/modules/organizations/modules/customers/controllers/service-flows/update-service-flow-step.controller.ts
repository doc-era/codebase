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
import { UpdateServiceFlowStepDto } from '../../dto/service-flows/update-service-flow-step.dto';
import { UpdateServiceFlowStepUseCase } from '../../useCases/service-flows/update-service-flow-step.useCase';

@ApiTags('Organizations - Customers - Service Flows')
@ApiBearerAuth()
@Controller('organizations/:orgId/customers/service-flows/:serviceFlowId/steps')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class UpdateServiceFlowStepController {
  constructor(
    private readonly updateServiceFlowStepUseCase: UpdateServiceFlowStepUseCase,
  ) {}

  @Put(':stepId')
  @RequireOrgPermission('service-flows.update')
  @ApiOperation({ summary: 'Atualizar um passo do fluxo de serviço' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('serviceFlowId') serviceFlowId: string,
    @Param('stepId') stepId: string,
    @Body() body: UpdateServiceFlowStepDto,
    @Request() req: any,
  ) {
    return this.updateServiceFlowStepUseCase.execute({
      organizationId,
      serviceFlowId,
      stepId,
      name: body.name,
      description: body.description,
      isActive: body.isActive,
      updatedByUserId: req.user.id,
    });
  }
}
