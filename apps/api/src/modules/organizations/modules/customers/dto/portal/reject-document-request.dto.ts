import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { Transform } from 'class-transformer';

export class RejectDocumentRequestDto {
  @ApiProperty({ description: 'Motivo, mostrado ao cliente', maxLength: 500 })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'validation.customers.reasonString' })
  @MinLength(1, { message: 'validation.customers.reasonRequired' })
  @MaxLength(500, { message: 'validation.dates.reasonMax' })
  reason!: string;
}
