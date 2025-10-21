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
import { MoveDocumentDto } from '../../dto/move-document.dto';
import { MoveDocumentUseCase } from '../../useCases/documents/move-document.useCase';

@ApiTags('Organizations - Documents')
@ApiBearerAuth()
@Controller('organizations/:orgId/documents')
@UseGuards(JwtAuthGuard)
export class MoveDocumentController {
  constructor(private readonly moveDocumentUseCase: MoveDocumentUseCase) {}

  @Patch(':documentId/move')
  @ApiOperation({ summary: 'Mover um documento para outra pasta' })
  async handle(
    @Param('orgId') organizationId: string,
    @Param('documentId') documentId: string,
    @Body() body: MoveDocumentDto,
    @Request() req: any,
  ) {
    return this.moveDocumentUseCase.execute({
      documentId,
      organizationId,
      userId: req.user.id,
      targetFolderId: body.targetFolderId,
    });
  }
}
