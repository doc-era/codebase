import {
  Controller,
  Post,
  Body,
  Param,
  UseGuards,
  Request,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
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
import { CreateSignatureImageDto } from '../dto/create-signature-image.dto';
import { SignatureImageType } from '../../../../../database/models/signature-image.model';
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
    // Parse JSON body if it's a string (multipart/form-data sends JSON as string)
    let dto: CreateSignatureImageDto;
    if (typeof body.type === 'string') {
      dto = {
        type: body.type as SignatureImageType,
        textData: body.textData ? JSON.parse(body.textData) : undefined,
        drawData: body.drawData,
      };
    } else {
      dto = body as CreateSignatureImageDto;
    }

    // Validate based on type
    if (dto.type === SignatureImageType.UPLOAD && !imageFile) {
      throw new BadRequestException('imageFile is required for upload type');
    }

    if (dto.type === SignatureImageType.TEXT && !dto.textData) {
      throw new BadRequestException('textData is required for text type');
    }

    if (dto.type === SignatureImageType.DRAW && !dto.drawData) {
      throw new BadRequestException('drawData is required for draw type');
    }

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
