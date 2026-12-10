import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PortalRoute } from '../../../shared/csrf/csrf.guard';
import { PortalAuthGuard } from '../auth/portal-auth.guard';
import { GetPortalSession } from '../auth/get-portal-session.decorator';
import type { PortalSession } from '../auth/portal-jwt.strategy';
import { ListPortalSignaturesUseCase } from './list-portal-signatures.useCase';
import { GetPortalSignatureUseCase } from './get-portal-signature.useCase';
import { GetPortalSignatureFileUseCase } from './get-portal-signature-file.useCase';
import { DeclinePortalSignatureUseCase } from './decline-portal-signature.useCase';
import { DeclinePortalSignatureDto } from './dtos';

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
  ) {
    return this.fileUseCase.execute({ session, signerId });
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
}
