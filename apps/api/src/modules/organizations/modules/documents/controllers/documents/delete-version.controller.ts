import {
  Controller,
  Delete,
  Param,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../../users/modules/auth/guards/jwt-auth.guard';
import { DeleteVersionUseCase } from '../../useCases/documents/delete-version.useCase';

@ApiTags('Organizations - Documents')
@ApiBearerAuth()
@Controller('organizations/:orgId/documents/:documentId/versions')
@UseGuards(JwtAuthGuard)
export class DeleteVersionController {
  constructor(private readonly deleteVersionUseCase: DeleteVersionUseCase) {}

  @Delete(':versionId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Excluir versão do documento',
    description:
      'Exclui uma versão específica do documento. Apenas o autor da versão pode excluí-la e deve manter pelo menos uma versão no documento.',
  })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('documentId') documentId: string,
    @Param('versionId') versionId: string,
    @Request() req: any,
  ) {
    await this.deleteVersionUseCase.execute({
      documentId,
      versionId,
      organizationId,
      userId: req.user.id,
    });
  }
}
