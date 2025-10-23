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
import { CreateDocumentDateDto } from '../../dto/create-document-date.dto';
import { CreateDocumentDateUseCase } from '../../useCases/dates/create-document-date.useCase';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { RequireOrgPermission } from '../../../../decorators/require-org-permission.decorator';

@ApiTags('Organizations - Documents - Dates')
@ApiBearerAuth()
@Controller('organizations/:orgId/documents/:docId/dates')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class CreateDocumentDateController {
  constructor(
    private readonly createDocumentDateUseCase: CreateDocumentDateUseCase,
  ) {}

  @Post()
  @RequireOrgPermission('dates.create')
  @ApiOperation({ summary: 'Criar uma data importante para o documento' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('docId') documentId: string,
    @Body() body: CreateDocumentDateDto,
    @Request() req: any,
  ) {
    return this.createDocumentDateUseCase.execute({
      organizationId,
      documentId,
      label: body.label,
      date: body.date,
      createdByUserId: req.user.id,
    });
  }
}
