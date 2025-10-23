import {
  Body,
  Controller,
  Param,
  Patch,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { UpdateDocumentDto } from '../../dto/update-document.dto';
import { UpdateDocumentUseCase } from '../../useCases/documents/update-document.useCase';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';

@ApiTags('Organizations - Documents')
@ApiBearerAuth()
@Controller('organizations/:orgId/documents')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class UpdateDocumentController {
  constructor(private readonly updateDocumentUseCase: UpdateDocumentUseCase) {}

  @RequireOrgPermission('documents.edit')
  @Patch(':documentId')
  @ApiOperation({ summary: 'Atualizar um documento' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('documentId') documentId: string,
    @Body() body: UpdateDocumentDto,
    @Request() req: any,
  ) {
    return this.updateDocumentUseCase.execute({
      documentId,
      organizationId,
      userId: req.user.id,
      name: body.name,
      description: body.description,
      departmentIds: body.departmentIds,
    });
  }
}
