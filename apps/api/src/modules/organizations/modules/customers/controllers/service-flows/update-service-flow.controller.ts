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
import { UpdateServiceFlowDto } from '../../dto/service-flows/update-service-flow.dto';
import { UpdateServiceFlowUseCase } from '../../useCases/service-flows/update-service-flow.useCase';

@ApiTags('Organizations - Customers - Service Flows')
@ApiBearerAuth()
@Controller('organizations/:orgId/customers/service-flows')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class UpdateServiceFlowController {
  constructor(
    private readonly updateServiceFlowUseCase: UpdateServiceFlowUseCase,
  ) {}

  @Put(':serviceFlowId')
  @RequireOrgPermission('service-flows.update')
  @ApiOperation({ summary: 'Atualizar um fluxo de serviço' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('serviceFlowId') serviceFlowId: string,
    @Body() body: UpdateServiceFlowDto,
    @Request() req: any,
  ) {
    return this.updateServiceFlowUseCase.execute({
      organizationId,
      serviceFlowId,
      name: body.name,
      description: body.description,
      isActive: body.isActive,
      folderTemplate: body.folderTemplate,
      updatedByUserId: req.user.id,
    });
  }
}
