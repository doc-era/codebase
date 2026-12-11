import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { PORTAL_UPLOAD_MAX_FILES } from '../upload-content-check';

export class CreatePortalUploadUrlDto {
  @ApiProperty({ example: 'Contrato social.pdf' })
  @IsString({ message: 'validation.portal.requests.filenameString' })
  @IsNotEmpty({ message: 'validation.portal.requests.filenameRequired' })
  @MaxLength(255, {
    message: 'validation.portal.requests.filenameMax',
  })
  filename!: string;

  @ApiProperty({ example: 'application/pdf' })
  @IsString({ message: 'validation.portal.requests.mimeTypeString' })
  @MaxLength(255, { message: 'validation.portal.requests.fileTypeNotAccepted' })
  mimeType!: string;

  @ApiProperty({ example: 102400, description: 'Tamanho em bytes' })
  @IsInt({ message: 'validation.portal.requests.sizeInvalid' })
  @Min(1, { message: 'validation.portal.requests.fileEmpty' })
  size!: number;
}

export class SubmitPortalFileDto {
  @ApiProperty({ description: 'Chave devolvida por upload-url' })
  @IsString({ message: 'validation.portal.requests.fileInvalid' })
  @IsNotEmpty({ message: 'validation.portal.requests.fileInvalid' })
  @MaxLength(300, { message: 'validation.portal.requests.fileInvalid' })
  key!: string;

  @ApiProperty({ example: 'Contrato social.pdf' })
  @IsString({ message: 'validation.portal.requests.filenameString' })
  @IsNotEmpty({ message: 'validation.portal.requests.filenameRequired' })
  @MaxLength(255, {
    message: 'validation.portal.requests.filenameMax',
  })
  filename!: string;
}

export class SubmitPortalRequestDto {
  @ApiProperty({ type: [SubmitPortalFileDto] })
  @IsArray({ message: 'validation.portal.requests.filesRequired' })
  @ArrayMinSize(1, { message: 'validation.portal.requests.filesRequired' })
  @ArrayMaxSize(PORTAL_UPLOAD_MAX_FILES, {
    message: 'validation.portal.requests.filesMax',
  })
  @ValidateNested({ each: true })
  @Type(() => SubmitPortalFileDto)
  files!: SubmitPortalFileDto[];
}
