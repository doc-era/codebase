import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { ApiConsumes, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { getClientIp } from '../../../shared/utils/get-client-ip';
import { parseSignatureImageInput } from '../../organizations/modules/document-signer/dto/signature-image-input';
import { PORTAL_SIGNING_THROTTLE } from '../portal-throttle';
import { PortalRoute } from '../../../shared/csrf/csrf.guard';
import { PortalAuthGuard } from '../auth/portal-auth.guard';
import { GetPortalSession } from '../auth/get-portal-session.decorator';
import type { PortalSession } from '../auth/portal-jwt.strategy';
import { ListPortalSignaturesUseCase } from './list-portal-signatures.useCase';
import { GetPortalSignatureUseCase } from './get-portal-signature.useCase';
import { GetPortalSignatureFileUseCase } from './get-portal-signature-file.useCase';
import { DeclinePortalSignatureUseCase } from './decline-portal-signature.useCase';
import { StartPortalBiometricUseCase } from './start-portal-biometric.useCase';
import { CheckPortalBiometricUseCase } from './check-portal-biometric.useCase';
import { CreatePortalSignatureImageUseCase } from './create-portal-signature-image.useCase';
import { SignPortalSignatureUseCase } from './sign-portal-signature.useCase';
import {
  DeclinePortalSignatureDto,
  PortalSignatureFileQueryDto,
  SignPortalSignatureDto,
} from './dtos';

@ApiTags('Portal')
@PortalRoute()
@UseGuards(PortalAuthGuard)
@Controller('portal/signatures')
export class PortalSignaturesController {
  constructor(
    private readonly listUseCase: ListPortalSignaturesUseCase,
    private readonly getUseCase: GetPortalSignatureUseCase,
    private readonly fileUseCase: GetPortalSignatureFileUseCase,
    private readonly declineUseCase: DeclinePortalSignatureUseCase,
    private readonly startBiometricUseCase: StartPortalBiometricUseCase,
    private readonly checkBiometricUseCase: CheckPortalBiometricUseCase,
    private readonly signatureImageUseCase: CreatePortalSignatureImageUseCase,
    private readonly signUseCase: SignPortalSignatureUseCase,
  ) {}

  @Get()
  list(@GetPortalSession() session: PortalSession) {
    return this.listUseCase.execute({ session });
  }

  @Get(':signerId')
  get(
    @GetPortalSession() session: PortalSession,
    @Param('signerId', new ParseUUIDPipe()) signerId: string,
  ) {
    return this.getUseCase.execute({ session, signerId });
  }

  @Get(':signerId/file')
  file(
    @GetPortalSession() session: PortalSession,
    @Param('signerId', new ParseUUIDPipe()) signerId: string,
    @Query() query: PortalSignatureFileQueryDto,
  ) {
    return this.fileUseCase.execute({
      session,
      signerId,
      disposition: query.disposition,
    });
  }

  @Post(':signerId/decline')
  @HttpCode(HttpStatus.OK)
  decline(
    @GetPortalSession() session: PortalSession,
    @Param('signerId', new ParseUUIDPipe()) signerId: string,
    @Body() body: DeclinePortalSignatureDto,
  ) {
    return this.declineUseCase.execute({
      session,
      signerId,
      reason: body.reason,
    });
  }

  @Post(':signerId/biometric')
  // Each start creates a verification record
  @Throttle(PORTAL_SIGNING_THROTTLE)
  startBiometric(
    @GetPortalSession() session: PortalSession,
    @Param('signerId', new ParseUUIDPipe()) signerId: string,
  ) {
    return this.startBiometricUseCase.execute({ session, signerId });
  }

  /**
   * Polled while the client verifies. Attaching here is intentional: only
   * this signer's own latest COMPLETED match, unconsumed, attached once.
   */
  @Get(':signerId/biometric')
  checkBiometric(
    @GetPortalSession() session: PortalSession,
    @Param('signerId', new ParseUUIDPipe()) signerId: string,
  ) {
    return this.checkBiometricUseCase.execute({ session, signerId });
  }

  @Post(':signerId/signature-image')
  // Each call stores an image
  @Throttle(PORTAL_SIGNING_THROTTLE)
  @ApiConsumes('multipart/form-data', 'application/json')
  @UseInterceptors(FileInterceptor('imageFile'))
  signatureImage(
    @GetPortalSession() session: PortalSession,
    @Param('signerId', new ParseUUIDPipe()) signerId: string,
    @Body() body: any,
    @UploadedFile() imageFile?: Express.Multer.File,
  ) {
    // Same input and checks as the public (token) and member routes
    const input = parseSignatureImageInput(body, imageFile);
    return this.signatureImageUseCase.execute({
      session,
      signerId,
      input,
      imageFile,
    });
  }

  @Post(':signerId/sign')
  @Throttle(PORTAL_SIGNING_THROTTLE)
  @HttpCode(HttpStatus.OK)
  sign(
    @GetPortalSession() session: PortalSession,
    @Param('signerId', new ParseUUIDPipe()) signerId: string,
    @Body() body: SignPortalSignatureDto,
    @Req() request: Request,
  ) {
    return this.signUseCase.execute({
      session,
      signerId,
      cpf: body.cpf,
      signatureImageId: body.signatureImageId,
      ipAddress: getClientIp(request),
      userAgent: request.headers['user-agent'],
    });
  }
}
