import {
  Controller,
  Post,
  Body,
  Param,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiConsumes, ApiOperation, ApiTags, ApiParam } from '@nestjs/swagger';
import { CreateSignatureImageUseCase } from '../useCases/signature-images/create-signature-image.useCase';
import { parseSignatureImageInput } from '../dto/signature-image-input';
import { InjectModel } from '@nestjs/sequelize';
import { SignatureRequestSigner } from '../../../../../database/models/signature-request-signer.model';
import {
  SignatureAccessCode,
  AccessCodeType,
} from '../../../../../database/models/signature-access-code.model';
import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../shared/i18n/app.exception';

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
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.signatureImage.sessionTokenRequired',
      );
    }

    // Validate token and sessionToken by finding the signer
    const signer = await this.signerModel.findOne({
      where: {
        accessToken: token,
        isExternal: true,
      },
    });

    if (!signer) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.signing.tokenNotFound',
      );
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
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.sessionInvalid',
      );
    }

    // Check if session token is expired
    if (
      accessCodeRecord.sessionExpiresAt &&
      new Date() > accessCodeRecord.sessionExpiresAt
    ) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.sessionExpired',
      );
    }

    // Check if session token was already used (for signing, but we allow creating signature before signing)
    // We don't check sessionUsedAt here because creating signature doesn't consume the session token

    const dto = parseSignatureImageInput(body, imageFile);

    return this.createSignatureImageUseCase.execute({
      signerId: signer.id,
      type: dto.type,
      textData: dto.textData,
      imageFile,
      drawData: dto.drawData,
    });
  }
}
