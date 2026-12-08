import {
  Controller,
  Post,
  UseInterceptors,
  UploadedFile,
  UseGuards,
  Request,
  Query,
  Param,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiOperation,
  ApiTags,
  ApiParam,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../organizations/guards/organization-permissions.guard';
import { UploadFileUseCase } from '../useCases/uploadFile.useCase';
import { decodeUploadFilename } from '../../../shared/utils/decode-upload-filename';

@ApiTags('Storage')
@ApiBearerAuth()
@Controller('storage')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard)
export class UploadFileController {
  constructor(private readonly uploadFileUseCase: UploadFileUseCase) {}

  @Post(':orgId/upload')
  @ApiOperation({
    summary: 'Upload de arquivo para uma organização',
    description:
      'Faz upload de um arquivo e associa à organização especificada',
  })
  @ApiParam({
    name: 'orgId',
    description: 'ID da organização',
    type: 'string',
  })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file'))
  async handle(
    @UploadedFile() file: Express.Multer.File,
    @Param('orgId') organizationId: string,
    @Query('folder') folder: string = 'uploads',
    @Request() req: any,
  ) {
    if (file) {
      file.originalname = decodeUploadFilename(file.originalname);
    }

    return this.uploadFileUseCase.execute({
      file,
      folder,
      userId: req.user.id,
      organizationId,
    });
  }
}
