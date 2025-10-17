import {
  Controller,
  Post,
  UseInterceptors,
  UploadedFile,
  UseGuards,
  Request,
  Query,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../users/modules/auth/guards/jwt-auth.guard';
import { UploadFileUseCase } from '../useCases/uploadFile.useCase';

@ApiTags('Storage')
@ApiBearerAuth()
@Controller('storage')
@UseGuards(JwtAuthGuard)
export class UploadFileController {
  constructor(private readonly uploadFileUseCase: UploadFileUseCase) {}

  @Post('upload')
  @ApiOperation({ summary: 'Upload de arquivo genérico' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file'))
  async handle(
    @UploadedFile() file: Express.Multer.File,
    @Query('folder') folder: string = 'uploads',
    @Request() req: any,
  ) {
    return this.uploadFileUseCase.execute({
      file,
      folder,
      userId: req.user.id,
    });
  }
}
