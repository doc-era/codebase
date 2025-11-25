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
import { CreateServiceFlowStepDocumentDto } from '../../dto/service-flows/create-service-flow-step-document.dto';
import { CreateServiceFlowStepDocumentUseCase } from '../../useCases/service-flows/create-service-flow-step-document.useCase';

@ApiTags('Organizations - Customers - Service Flows')
@ApiBearerAuth()
@Controller(
  'organizations/:orgId/customers/service-flows/:serviceFlowId/steps/:stepId/documents',
)
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class CreateServiceFlowStepDocumentController {
  constructor(
    private readonly createServiceFlowStepDocumentUseCase: CreateServiceFlowStepDocumentUseCase,
  ) {}

  @Post()
  @RequireOrgPermission('service-flows.update')
  @ApiOperation({ summary: 'Vincular documento a um passo do fluxo' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('serviceFlowId') serviceFlowId: string,
    @Param('stepId') stepId: string,
    @Body() body: CreateServiceFlowStepDocumentDto,
    @Request() req: any,
  ) {
    return this.createServiceFlowStepDocumentUseCase.execute({
      organizationId,
      serviceFlowId,
      stepId,
      name: body.name,
      isRequired: body.isRequired,
      createdByUserId: req.user.id,
    });
  }
}
