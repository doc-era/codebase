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
import { CreateDocumentDto } from '../../dto/create-document.dto';
import { CreateDocumentUseCase } from '../../useCases/documents/create-document.useCase';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { CurrentMember } from '../../../../decorators/current-member.decorator';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';

@ApiTags('Organizations - Documents')
@ApiBearerAuth()
@Controller('organizations/:orgId/documents')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class CreateDocumentController {
  constructor(private readonly createDocumentUseCase: CreateDocumentUseCase) {}

  @Post()
  @RequireOrgPermission('documents.create')
  @ApiOperation({ summary: 'Criar um novo documento' })
  async handle(
    @Param('orgId') organizationId: string,
    @Body() body: CreateDocumentDto,
    @Request() req: any,
    @CurrentMember() member: OrganizationMember,
  ) {
    return this.createDocumentUseCase.execute({
      organizationId,
      name: body.name,
      description: body.description,
      folderId: body.folderId,
      departmentIds: body.departmentIds,
      documentTypeIds: body.documentTypeIds,
      storageFileId: body.storageFileId,
      dates: body.dates,
      createdByUserId: req.user.id,
      memberId: member.id,
    });
  }
}
