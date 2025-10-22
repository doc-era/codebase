import {
  Controller,
  Post,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../../guards/organization-permissions.guard';
import { InjectModel } from '@nestjs/sequelize';
import DocumentVersion from '../../../../../../database/models/document-version.model';
import { ScheduleTaskUseCase } from '../../../../../tasks/useCases/schedule-task.useCase';
import { TaskType } from '../../../../../../shared/enums/task-type.enum';

@ApiTags('Organizations - Documents - Suggested Dates')
@ApiBearerAuth()
@Controller('organizations/:orgId/documents/:docId/suggested-dates')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class ForceExtractDatesController {
  constructor(
    @InjectModel(DocumentVersion)
    private readonly documentVersionModel: typeof DocumentVersion,
    private readonly scheduleTaskUseCase: ScheduleTaskUseCase,
  ) {}

  @Post('extract')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({
    summary: 'Forçar extração de datas',
    description:
      'Força a extração de datas de um documento. Útil para reprocessamento ou debug.',
  })
  @ApiResponse({
    status: 202,
    description: 'Extração agendada com sucesso',
  })
  @ApiResponse({
    status: 401,
    description: 'Não autorizado',
  })
  @ApiResponse({
    status: 404,
    description: 'Documento ou versão não encontrados',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('docId') documentId: string,
  ) {
    // Find the latest version of the document
    const latestVersion = await this.documentVersionModel.findOne({
      where: { documentId },
      order: [['version_number', 'DESC']],
    });

    if (!latestVersion) {
      throw new NotFoundException(
        `No version found for document ${documentId}`,
      );
    }

    // Schedule extraction task
    await this.scheduleTaskUseCase.execute({
      taskType: TaskType.EXTRACT_DOCUMENT_DATES,
      scheduledAt: new Date(),
      payload: {
        documentVersionId: latestVersion.id,
        organizationId,
      },
      priority: 4,
      maxRetries: 2,
      createdBy: 'manual',
    });

    return {
      message: 'Date extraction scheduled successfully',
      documentVersionId: latestVersion.id,
    };
  }
}
