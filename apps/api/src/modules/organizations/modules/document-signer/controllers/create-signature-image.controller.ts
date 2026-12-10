import {
  Controller,
  Post,
  Body,
  Param,
  UseGuards,
  Request,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiOperation,
  ApiTags,
  ApiParam,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { OwnMemberGuard } from '../../../guards/own-member.guard';
import { CreateSignatureImageUseCase } from '../useCases/signature-images/create-signature-image.useCase';
import { parseSignatureImageInput } from '../dto/signature-image-input';
import { AllowWhenReadOnly } from '../../../decorators/allow-when-read-only.decorator';

@ApiTags('Signature Images')
@ApiBearerAuth()
@Controller('organizations')
@UseGuards(JwtAuthGuard, OrganizationPermissionsGuard, OwnMemberGuard)
export class CreateSignatureImageController {
  constructor(
    private readonly createSignatureImageUseCase: CreateSignatureImageUseCase,
  ) {}

  @AllowWhenReadOnly(
    'member: own signature images (needed to sign requests already sent)',
  )
  @Post(':orgId/members/:memberId/signature-images')
  @ApiOperation({
    summary: 'Criar imagem de assinatura para um membro',
    description:
      'Cria uma nova imagem de assinatura através de texto, upload ou desenho',
  })
  @ApiParam({
    name: 'orgId',
    description: 'ID da organização',
    type: 'string',
  })
  @ApiParam({
    name: 'memberId',
    description: 'ID do membro',
    type: 'string',
  })
  @ApiConsumes('multipart/form-data', 'application/json')
  @UseInterceptors(FileInterceptor('imageFile'))
  async handle(
    @Param('orgId') organizationId: string,
    @Param('memberId') memberId: string,
    @Body() body: any,
    @UploadedFile() imageFile?: Express.Multer.File,
    @Request() req?: any,
  ) {
    const dto = parseSignatureImageInput(body, imageFile);

    return this.createSignatureImageUseCase.execute({
      organizationId,
      memberId,
      type: dto.type,
      textData: dto.textData,
      imageFile,
      drawData: dto.drawData,
      userId: req.user.id,
    });
  }
}
