import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { CustomerProductGuard } from '../../guards/customer-product.guard';
import {
  CreateDocumentRequestDto,
  ListDocumentRequestsQueryDto,
} from '../../dto/portal/create-document-request.dto';
import { RejectDocumentRequestDto } from '../../dto/portal/reject-document-request.dto';
import { CreateDocumentRequestUseCase } from '../../useCases/portal/requests/create-document-request.useCase';
import { ListDocumentRequestsUseCase } from '../../useCases/portal/requests/list-document-requests.useCase';
import { CancelDocumentRequestUseCase } from '../../useCases/portal/requests/cancel-document-request.useCase';
import { AcceptDocumentRequestUseCase } from '../../useCases/portal/requests/accept-document-request.useCase';
import { RejectDocumentRequestUseCase } from '../../useCases/portal/requests/reject-document-request.useCase';
import { CustomerDocumentRequestStatus } from '../../../../../../database/models/customer-document-request.model';

@ApiTags('Organizations - Customers')
@ApiBearerAuth()
@Controller('organizations/:orgId/customers/:customerId/document-requests')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, CustomerProductGuard)
export class CustomerDocumentRequestsController {
  constructor(
    private readonly createUseCase: CreateDocumentRequestUseCase,
    private readonly listUseCase: ListDocumentRequestsUseCase,
    private readonly cancelUseCase: CancelDocumentRequestUseCase,
    private readonly acceptUseCase: AcceptDocumentRequestUseCase,
    private readonly rejectUseCase: RejectDocumentRequestUseCase,
  ) {}

  @Post()
  @RequireOrgPermission('customers.portal_share')
  @ApiOperation({ summary: 'Solicitar um documento ao cliente pelo portal' })
  async create(
    @Param('orgId') organizationId: string,
    @Param('customerId') customerId: string,
    @Body() body: CreateDocumentRequestDto,
    @Request() req: any,
  ) {
    return this.createUseCase.execute({
      organizationId,
      customerId,
      userId: req.user.id,
      ...body,
    });
  }

  @Get()
  @RequireOrgPermission('customers.portal_share')
  @ApiOperation({ summary: 'Listar as solicitações de documento do cliente' })
  async list(
    @Param('orgId') organizationId: string,
    @Param('customerId') customerId: string,
    @Query() query: ListDocumentRequestsQueryDto,
  ) {
    return this.listUseCase.execute({
      organizationId,
      customerId,
      status: query.status as CustomerDocumentRequestStatus | undefined,
    });
  }

  @Post(':requestId/cancel')
  @HttpCode(HttpStatus.OK)
  @RequireOrgPermission('customers.portal_share')
  @ApiOperation({ summary: 'Cancelar uma solicitação pendente' })
  async cancel(
    @Param('orgId') organizationId: string,
    @Param('customerId') customerId: string,
    @Param('requestId') requestId: string,
    @Request() req: any,
  ) {
    return this.cancelUseCase.execute({
      organizationId,
      customerId,
      requestId,
      userId: req.user.id,
    });
  }

  @Post(':requestId/accept')
  @HttpCode(HttpStatus.OK)
  @RequireOrgPermission('customers.portal_share')
  @ApiOperation({ summary: 'Aceitar o documento enviado pelo cliente' })
  async accept(
    @Param('orgId') organizationId: string,
    @Param('customerId') customerId: string,
    @Param('requestId') requestId: string,
    @Request() req: any,
  ) {
    return this.acceptUseCase.execute({
      organizationId,
      customerId,
      requestId,
      userId: req.user.id,
    });
  }

  @Post(':requestId/reject')
  @HttpCode(HttpStatus.OK)
  @RequireOrgPermission('customers.portal_share')
  @ApiOperation({ summary: 'Recusar o documento enviado e pedir novo envio' })
  async reject(
    @Param('orgId') organizationId: string,
    @Param('customerId') customerId: string,
    @Param('requestId') requestId: string,
    @Body() body: RejectDocumentRequestDto,
    @Request() req: any,
  ) {
    return this.rejectUseCase.execute({
      organizationId,
      customerId,
      requestId,
      userId: req.user.id,
      reason: body.reason,
    });
  }
}
