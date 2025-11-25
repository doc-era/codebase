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
import { UpdateServiceFlowStepDocumentDto } from '../../dto/service-flows/update-service-flow-step-document.dto';
import { UpdateServiceFlowStepDocumentUseCase } from '../../useCases/service-flows/update-service-flow-step-document.useCase';

@ApiTags('Organizations - Customers - Service Flows')
@ApiBearerAuth()
@Controller(
  'organizations/:orgId/customers/service-flows/:serviceFlowId/steps/:stepId/documents',
)
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class UpdateServiceFlowStepDocumentController {
  constructor(
    private readonly updateServiceFlowStepDocumentUseCase: UpdateServiceFlowStepDocumentUseCase,
  ) {}

  @Put(':documentId')
  @RequireOrgPermission('service-flows.update')
  @ApiOperation({ summary: 'Atualizar documento de um passo' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('serviceFlowId') serviceFlowId: string,
    @Param('stepId') stepId: string,
    @Param('documentId') documentId: string,
    @Body() body: UpdateServiceFlowStepDocumentDto,
    @Request() req: any,
  ) {
    return this.updateServiceFlowStepDocumentUseCase.execute({
      organizationId,
      serviceFlowId,
      stepId,
      documentId,
      name: body.name,
      isRequired: body.isRequired,
      updatedByUserId: req.user.id,
    });
  }
}
