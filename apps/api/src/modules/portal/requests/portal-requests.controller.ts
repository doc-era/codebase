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
import { Throttle } from '@nestjs/throttler';
import { PortalRoute } from '../../../shared/csrf/csrf.guard';
import { PortalAuthGuard } from '../auth/portal-auth.guard';
import { GetPortalSession } from '../auth/get-portal-session.decorator';
import type { PortalSession } from '../auth/portal-jwt.strategy';
import { PORTAL_UPLOAD_URL_THROTTLE } from '../portal-throttle';
import { ListPortalRequestsUseCase } from './list-portal-requests.useCase';
import { CreatePortalUploadUrlUseCase } from './create-portal-upload-url.useCase';
import { SubmitPortalRequestUseCase } from './submit-portal-request.useCase';
import {
  CreatePortalUploadUrlDto,
  SubmitPortalRequestDto,
} from './dtos/portal-requests.dto';

@ApiTags('Portal')
@PortalRoute()
@UseGuards(PortalAuthGuard)
@Controller('portal/requests')
export class PortalRequestsController {
  constructor(
    private readonly listUseCase: ListPortalRequestsUseCase,
    private readonly uploadUrlUseCase: CreatePortalUploadUrlUseCase,
    private readonly submitUseCase: SubmitPortalRequestUseCase,
  ) {}

  @Get()
  list(@GetPortalSession() session: PortalSession) {
    return this.listUseCase.execute({ session });
  }

  @Post(':requestId/upload-url')
  // Bounded per session: URLs are free to ask for until a submit stores files
  @Throttle(PORTAL_UPLOAD_URL_THROTTLE)
  @HttpCode(HttpStatus.OK)
  uploadUrl(
    @GetPortalSession() session: PortalSession,
    @Param('requestId', new ParseUUIDPipe()) requestId: string,
    @Body() body: CreatePortalUploadUrlDto,
  ) {
    return this.uploadUrlUseCase.execute({ session, requestId, ...body });
  }

  @Post(':requestId/submit')
  @HttpCode(HttpStatus.OK)
  submit(
    @GetPortalSession() session: PortalSession,
    @Param('requestId', new ParseUUIDPipe()) requestId: string,
    @Body() body: SubmitPortalRequestDto,
  ) {
    return this.submitUseCase.execute({
      session,
      requestId,
      files: body.files,
    });
  }
}
