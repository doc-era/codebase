import {
  Controller,
  Post,
  Body,
  Param,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiConsumes,
  ApiOperation,
  ApiTags,
  ApiParam,
} from '@nestjs/swagger';
import { CreateSignatureImageUseCase } from '../useCases/signature-images/create-signature-image.useCase';
import { CreateSignatureImageDto } from '../dto/create-signature-image.dto';
import { SignatureImageType } from '../../../../../database/models/signature-image.model';
import { InjectModel } from '@nestjs/sequelize';
import { SignatureRequestSigner } from '../../../../../database/models/signature-request-signer.model';
import { SignatureAccessCode, AccessCodeType } from '../../../../../database/models/signature-access-code.model';
import { NotFoundException } from '@nestjs/common';

@ApiTags('Public - Document Signer')
@Controller('public/sign')
export class CreateExternalSignatureImageController {
  constructor(
    private readonly createSignatureImageUseCase: CreateSignatureImageUseCase,
    @InjectModel(SignatureRequestSigner)
    private readonly signerModel: typeof SignatureRequestSigner,
    @InjectModel(SignatureAccessCode)
    private readonly accessCodeModel: typeof SignatureAccessCode,
  ) {}

  @Post(':token/create-signature')
  @ApiOperation({
    summary: 'Criar imagem de assinatura para signatário externo',
    description:
      'Endpoint público que cria uma assinatura personalizada para um signatário externo. Requer token e sessionToken válidos.',
  })
  @ApiParam({
    name: 'token',
    description: 'Token de acesso do signatário',
    type: 'string',
  })
  @ApiConsumes('multipart/form-data', 'application/json')
  @UseInterceptors(FileInterceptor('imageFile'))
  async handle(
    @Param('token') token: string,
    @Body() body: any & { sessionToken?: string },
    @UploadedFile() imageFile?: Express.Multer.File,
  ) {
    const { sessionToken } = body;

    if (!sessionToken) {
      throw new BadRequestException('sessionToken é obrigatório');
    }

    // Validate token and sessionToken by finding the signer
    const signer = await this.signerModel.findOne({
      where: {
        accessToken: token,
        isExternal: true,
      },
    });

    if (!signer) {
      throw new NotFoundException('Token de assinatura não encontrado');
    }

    // Verify sessionToken is valid
    const accessCodeRecord = await this.accessCodeModel.findOne({
      where: {
        signerId: signer.id,
        sessionToken,
        codeType: AccessCodeType.SIGNING,
      },
    });

    if (!accessCodeRecord) {
      throw new BadRequestException('Token de sessão inválido');
    }

    // Check if session token is expired
    if (
      accessCodeRecord.sessionExpiresAt &&
      new Date() > accessCodeRecord.sessionExpiresAt
    ) {
      throw new BadRequestException('Token de sessão expirado');
    }

    // Check if session token was already used (for signing, but we allow creating signature before signing)
    // We don't check sessionUsedAt here because creating signature doesn't consume the session token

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
      signerId: signer.id,
      type: dto.type,
      textData: dto.textData,
      imageFile,
      drawData: dto.drawData,
    });
  }
}

