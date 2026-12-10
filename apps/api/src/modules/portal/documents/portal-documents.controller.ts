import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PortalRoute } from '../../../shared/csrf/csrf.guard';
import { PortalAuthGuard } from '../auth/portal-auth.guard';
import { GetPortalSession } from '../auth/get-portal-session.decorator';
import type { PortalSession } from '../auth/portal-jwt.strategy';
import {
  ListPortalDocumentsUseCase,
  PORTAL_DEFAULT_LIMIT,
  PORTAL_MAX_LIMIT,
} from './list-portal-documents.useCase';
import { GetPortalDocumentFileUseCase } from './get-portal-document-file.useCase';

export class ListPortalDocumentsQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(PORTAL_MAX_LIMIT)
  limit?: number = PORTAL_DEFAULT_LIMIT;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;
}

export class PortalDocumentFileQueryDto {
  @IsOptional()
  @IsIn(['inline', 'attachment'])
  disposition?: 'inline' | 'attachment' = 'inline';
}

@ApiTags('Portal')
@PortalRoute()
@UseGuards(PortalAuthGuard)
@Controller('portal/documents')
export class PortalDocumentsController {
  constructor(
    private readonly listUseCase: ListPortalDocumentsUseCase,
    private readonly getFileUseCase: GetPortalDocumentFileUseCase,
  ) {}

  @Get()
  list(
    @GetPortalSession() session: PortalSession,
    @Query() query: ListPortalDocumentsQueryDto,
  ) {
    return this.listUseCase.execute({ session, ...query });
  }

  @Get(':documentId/file')
  file(
    @GetPortalSession() session: PortalSession,
    @Param('documentId', new ParseUUIDPipe()) documentId: string,
    @Query() query: PortalDocumentFileQueryDto,
  ) {
    return this.getFileUseCase.execute({
      session,
      documentId,
      disposition: query.disposition,
    });
  }
}
