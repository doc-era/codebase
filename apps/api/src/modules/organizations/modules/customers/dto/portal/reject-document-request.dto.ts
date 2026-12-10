import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { Transform } from 'class-transformer';

export class RejectDocumentRequestDto {
  @ApiProperty({ description: 'Motivo, mostrado ao cliente', maxLength: 500 })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'Motivo deve ser um texto' })
  @MinLength(1, { message: 'Informe o motivo' })
  @MaxLength(500, { message: 'Motivo deve ter no máximo 500 caracteres' })
  reason!: string;
}
