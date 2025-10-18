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

@ApiTags('Organizations - Documents')
@ApiBearerAuth()
@Controller('organizations/:orgId/documents')
@UseGuards(JwtAuthGuard)
export class CreateDocumentController {
  constructor(private readonly createDocumentUseCase: CreateDocumentUseCase) {}

  @Post()
  @ApiOperation({ summary: 'Criar um novo documento' })
  async handle(
    @Param('orgId') organizationId: string,
    @Body() body: CreateDocumentDto,
    @Request() req: any,
  ) {
    return this.createDocumentUseCase.execute({
      organizationId,
      name: body.name,
      description: body.description,
      folderId: body.folderId,
      departmentIds: body.departmentIds,
      storageFileId: body.storageFileId,
      dates: body.dates,
      createdByUserId: req.user.id,
    });
  }
}
