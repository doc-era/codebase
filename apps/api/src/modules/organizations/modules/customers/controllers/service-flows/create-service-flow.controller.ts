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
import { CreateServiceFlowDto } from '../../dto/service-flows/create-service-flow.dto';
import { CreateServiceFlowUseCase } from '../../useCases/service-flows/create-service-flow.useCase';

@ApiTags('Organizations - Customers - Service Flows')
@ApiBearerAuth()
@Controller('organizations/:orgId/customers/service-flows')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class CreateServiceFlowController {
  constructor(
    private readonly createServiceFlowUseCase: CreateServiceFlowUseCase,
  ) {}

  @Post()
  @RequireOrgPermission('service-flows.create')
  @ApiOperation({ summary: 'Criar um novo fluxo de serviço' })
  async handle(
    @Param('orgId') organizationId: string,
    @Body() body: CreateServiceFlowDto,
    @Request() req: any,
  ) {
    return this.createServiceFlowUseCase.execute({
      organizationId,
      name: body.name,
      description: body.description,
      isActive: body.isActive,
      folderTemplate: body.folderTemplate,
      createdByUserId: req.user.id,
    });
  }
}
