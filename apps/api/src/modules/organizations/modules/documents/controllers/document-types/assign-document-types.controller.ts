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
import { AssignDocumentTypesDto } from '../../dto/document-types/assign-document-types.dto';
import { AssignDocumentTypesUseCase } from '../../useCases/document-types/assign-document-types.useCase';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { OrganizationMember } from '../../../../../../database/models/organization-member.model';
import { InjectModel } from '@nestjs/sequelize';

@ApiTags('Organizations - Documents')
@ApiBearerAuth()
@Controller('organizations/:orgId/documents')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class AssignDocumentTypesController {
  constructor(
    private readonly assignDocumentTypesUseCase: AssignDocumentTypesUseCase,
    @InjectModel(OrganizationMember)
    private readonly organizationMemberModel: typeof OrganizationMember,
  ) {}

  @Put(':documentId/types')
  @RequireOrgPermission('document-types.update')
  @ApiOperation({ summary: 'Atribuir tipos de documento a um documento' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('documentId') documentId: string,
    @Body() body: AssignDocumentTypesDto,
    @Request() req: any,
  ) {
    // Get current member
    const member = await this.organizationMemberModel.findOne({
      where: {
        organizationId,
        userId: req.user.id,
      },
    });

    if (!member) {
      throw new Error('Membro da organização não encontrado');
    }

    return this.assignDocumentTypesUseCase.execute({
      organizationId,
      documentId,
      documentTypeIds: body.documentTypeIds,
      assignedByMemberId: member.id,
    });
  }
}
