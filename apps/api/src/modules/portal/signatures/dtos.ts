import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class DeclinePortalSignatureDto {
  @ApiProperty({ maxLength: 500 })
  @IsString({ message: 'Motivo deve ser uma string' })
  @IsNotEmpty({ message: 'Motivo é obrigatório' })
  @MaxLength(500, { message: 'Motivo deve ter no máximo 500 caracteres' })
  reason!: string;
}
