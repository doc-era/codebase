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
import { CreateCustomerServiceFlowStepDocumentDto } from '../../dto/customer-service-flows/create-customer-service-flow-step-document.dto';
import { CreateCustomerServiceFlowStepDocumentUseCase } from '../../useCases/customer-service-flows/create-customer-service-flow-step-document.useCase';

@ApiTags('Organizations - Customers - Customer Service Flows')
@ApiBearerAuth()
@Controller(
  'organizations/:orgId/customers/:customerId/service-flows/:customerServiceFlowId/steps/:stepId/documents',
)
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class CreateCustomerServiceFlowStepDocumentController {
  constructor(
    private readonly createCustomerServiceFlowStepDocumentUseCase: CreateCustomerServiceFlowStepDocumentUseCase,
  ) {}

  @Post()
  @RequireOrgPermission('customers.read')
  @ApiOperation({
    summary: 'Vincular documento a um step do serviço contratado',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('customerId') customerId: string,
    @Param('customerServiceFlowId') customerServiceFlowId: string,
    @Param('stepId') stepId: string,
    @Body() body: CreateCustomerServiceFlowStepDocumentDto,
    @Request() req: any,
  ) {
    return this.createCustomerServiceFlowStepDocumentUseCase.execute({
      organizationId,
      customerId,
      customerServiceFlowId,
      stepId,
      serviceFlowStepDocumentId: body.serviceFlowStepDocumentId,
      documentId: body.documentId,
      versionId: body.versionId,
      userId: req.user.id,
    });
  }
}

