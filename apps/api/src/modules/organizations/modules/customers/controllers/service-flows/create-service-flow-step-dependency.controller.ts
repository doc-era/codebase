import {
  Body,
  Controller,
  Param,
  Post,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { CustomerProductGuard } from '../../guards/customer-product.guard';
import { CreateServiceFlowStepDependencyDto } from '../../dto/service-flows/create-service-flow-step-dependency.dto';
import { CreateServiceFlowStepDependencyUseCase } from '../../useCases/service-flows/create-service-flow-step-dependency.useCase';

@ApiTags('Organizations - Customers - Service Flows')
@ApiBearerAuth()
@Controller(
  'organizations/:orgId/customers/service-flows/:serviceFlowId/steps/:stepId/dependencies',
)
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class CreateServiceFlowStepDependencyController {
  constructor(
    private readonly createServiceFlowStepDependencyUseCase: CreateServiceFlowStepDependencyUseCase,
  ) {}

  @Post()
  @RequireOrgPermission('service-flows.update')
  @ApiOperation({ summary: 'Criar dependência entre passos' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('serviceFlowId') serviceFlowId: string,
    @Param('stepId') stepId: string,
    @Body() body: CreateServiceFlowStepDependencyDto,
    @Request() req: any,
  ) {
    return this.createServiceFlowStepDependencyUseCase.execute({
      organizationId,
      serviceFlowId,
      stepId,
      dependsOnStepId: body.dependsOnStepId,
      createdByUserId: req.user.id,
    });
  }
}
