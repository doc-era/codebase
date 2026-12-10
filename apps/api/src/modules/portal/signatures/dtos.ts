import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class DeclinePortalSignatureDto {
  @ApiProperty({ maxLength: 500 })
  @IsString({ message: 'Motivo deve ser uma string' })
  @IsNotEmpty({ message: 'Motivo é obrigatório' })
  @MaxLength(500, { message: 'Motivo deve ter no máximo 500 caracteres' })
  reason!: string;
}

export class SignPortalSignatureDto {
  @ApiProperty({
    description: 'CPF typed by the signer (with or without the mask)',
    example: '529.982.247-25',
  })
  @IsString({ message: 'CPF deve ser uma string' })
  @IsNotEmpty({ message: 'CPF é obrigatório' })
  @MaxLength(20, { message: 'CPF inválido' })
  cpf!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID(undefined, { message: 'Imagem de assinatura inválida' })
  signatureImageId?: string;
}

export class PortalSignatureFileQueryDto {
  @IsOptional()
  @IsIn(['inline', 'attachment'])
  disposition?: 'inline' | 'attachment' = 'inline';
}
