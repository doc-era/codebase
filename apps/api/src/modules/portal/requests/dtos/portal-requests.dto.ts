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
  @IsString({ message: 'Nome do arquivo deve ser uma string' })
  @IsNotEmpty({ message: 'Nome do arquivo é obrigatório' })
  @MaxLength(255, {
    message: 'Nome do arquivo não pode exceder 255 caracteres',
  })
  filename!: string;

  @ApiProperty({ example: 'application/pdf' })
  @IsString({ message: 'Tipo do arquivo deve ser uma string' })
  @MaxLength(255, { message: 'Tipo de arquivo não aceito' })
  mimeType!: string;

  @ApiProperty({ example: 102400, description: 'Tamanho em bytes' })
  @IsInt({ message: 'Tamanho do arquivo inválido' })
  @Min(1, { message: 'O arquivo está vazio' })
  size!: number;
}

export class SubmitPortalFileDto {
  @ApiProperty({ description: 'Chave devolvida por upload-url' })
  @IsString({ message: 'Arquivo inválido' })
  @IsNotEmpty({ message: 'Arquivo inválido' })
  @MaxLength(300, { message: 'Arquivo inválido' })
  key!: string;

  @ApiProperty({ example: 'Contrato social.pdf' })
  @IsString({ message: 'Nome do arquivo deve ser uma string' })
  @IsNotEmpty({ message: 'Nome do arquivo é obrigatório' })
  @MaxLength(255, {
    message: 'Nome do arquivo não pode exceder 255 caracteres',
  })
  filename!: string;
}

export class SubmitPortalRequestDto {
  @ApiProperty({ type: [SubmitPortalFileDto] })
  @IsArray({ message: 'Envie ao menos um arquivo' })
  @ArrayMinSize(1, { message: 'Envie ao menos um arquivo' })
  @ArrayMaxSize(PORTAL_UPLOAD_MAX_FILES, {
    message: `Envie no máximo ${PORTAL_UPLOAD_MAX_FILES} arquivos`,
  })
  @ValidateNested({ each: true })
  @Type(() => SubmitPortalFileDto)
  files!: SubmitPortalFileDto[];
}
