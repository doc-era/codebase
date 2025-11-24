import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { CustomerProductGuard } from '../../guards/customer-product.guard';
import { ListServiceFlowsQueryDto } from '../../dto/service-flows/list-service-flows-query.dto';
import { ListServiceFlowsUseCase } from '../../useCases/service-flows/list-service-flows.useCase';

@ApiTags('Organizations - Customers - Service Flows')
@ApiBearerAuth()
@Controller('organizations/:orgId/customers/service-flows')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class ListServiceFlowsController {
  constructor(
    private readonly listServiceFlowsUseCase: ListServiceFlowsUseCase,
  ) {}

  @Get()
  @RequireOrgPermission('service-flows.read')
  @ApiOperation({ summary: 'Listar fluxos de serviço' })
  async handle(
    @Param('orgId') organizationId: string,
    @Query() query: ListServiceFlowsQueryDto,
    @Request() req: any,
  ) {
    return this.listServiceFlowsUseCase.execute({
      organizationId,
      userId: req.user.id,
      page: query.page,
      limit: query.limit,
      search: query.search,
      isActive: query.isActive,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
    });
  }
}
