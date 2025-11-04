import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../decorators/require-org-permission.decorator';
import { ListSignatureRequestsQueryDto } from '../dto/list-signature-requests-query.dto';
import { ListSignatureRequestsUseCase } from '../useCases/list-signature-requests.useCase';

@ApiTags('Organizations - Document Signer')
@ApiBearerAuth()
@Controller('organizations/:orgId/signature-requests')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class ListSignatureRequestsController {
  constructor(
    private readonly listSignatureRequestsUseCase: ListSignatureRequestsUseCase,
  ) {}

  @Get()
  @RequireOrgPermission('document_signer.view')
  @ApiOperation({ summary: 'Listar solicitações de assinatura' })
  async handle(
    @Param('orgId') organizationId: string,
    @Query() query: ListSignatureRequestsQueryDto,
  ) {
    return this.listSignatureRequestsUseCase.execute({
      organizationId,
      status: query.status,
      documentId: query.documentId,
      page: query.page,
      limit: query.limit,
    });
  }
}

