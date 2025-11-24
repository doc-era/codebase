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
import { CreateServiceFlowStepDto } from '../../dto/service-flows/create-service-flow-step.dto';
import { CreateServiceFlowStepUseCase } from '../../useCases/service-flows/create-service-flow-step.useCase';

@ApiTags('Organizations - Customers - Service Flows')
@ApiBearerAuth()
@Controller('organizations/:orgId/customers/service-flows/:serviceFlowId/steps')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class CreateServiceFlowStepController {
  constructor(
    private readonly createServiceFlowStepUseCase: CreateServiceFlowStepUseCase,
  ) {}

  @Post()
  @RequireOrgPermission('service-flows.update')
  @ApiOperation({ summary: 'Criar um novo passo no fluxo de serviço' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('serviceFlowId') serviceFlowId: string,
    @Body() body: CreateServiceFlowStepDto,
    @Request() req: any,
  ) {
    return this.createServiceFlowStepUseCase.execute({
      organizationId,
      serviceFlowId,
      name: body.name,
      description: body.description,
      isActive: body.isActive,
      position: body.position,
      createdByUserId: req.user.id,
    });
  }
}
