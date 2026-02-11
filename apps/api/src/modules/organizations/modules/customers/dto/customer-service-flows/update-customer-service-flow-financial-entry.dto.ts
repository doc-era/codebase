import {
  IsString,
  IsOptional,
  IsNumber,
  IsIn,
  MaxLength,
  Min,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

const ENTRY_TYPES = ['revenue', 'cost'] as const;

export class UpdateCustomerServiceFlowFinancialEntryDto {
  @ApiPropertyOptional({
    description: 'Tipo do lançamento',
    enum: ENTRY_TYPES,
  })
  @IsOptional()
  @IsString()
  @IsIn(ENTRY_TYPES)
  type?: (typeof ENTRY_TYPES)[number];

  @ApiPropertyOptional({
    description: 'Valor do lançamento',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  amount?: number;

  @ApiPropertyOptional({
    description: 'Código da moeda (ISO 4217)',
    maxLength: 3,
  })
  @IsOptional()
  @IsString()
  @MaxLength(3)
  currency?: string;

  @ApiPropertyOptional({
    description: 'Data do lançamento (YYYY-MM-DD)',
  })
  @IsOptional()
  @IsString()
  entryDate?: string;

  @ApiPropertyOptional({
    description: 'Descrição do lançamento',
    maxLength: 2000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({
    description: 'Referência externa',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  reference?: string;
}
