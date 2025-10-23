import { Controller, Patch, Param, Body, UseGuards, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { ResolveDocumentDateDto } from '../../dto/resolve-document-date.dto';
import { ResolveDocumentDateUseCase } from '../../useCases/dates/resolve-document-date.useCase';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';

@ApiTags('Organizations - Documents - Dates')
@ApiBearerAuth()
@Controller('organizations/:orgId/documents/:docId/dates/:dateId')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class ResolveDocumentDateController {
  constructor(
    private readonly resolveDocumentDateUseCase: ResolveDocumentDateUseCase,
  ) {}

  @Patch('resolve')
  @RequireOrgPermission('dates.edit')
  @ApiOperation({ summary: 'Resolver ou desresolver uma data importante' })
  async resolve(
    @Param('orgId') orgId: string,
    @Param('docId') docId: string,
    @Param('dateId') dateId: string,
    @Body() body: ResolveDocumentDateDto,
    @Req() req: any,
  ) {
    const userId = req.user.id;

    return this.resolveDocumentDateUseCase.execute({
      organizationId: orgId,
      documentId: docId,
      dateId,
      resolved: body.resolved,
      resolutionNotes: body.resolutionNotes,
      resolvedByUserId: userId,
    });
  }
}
