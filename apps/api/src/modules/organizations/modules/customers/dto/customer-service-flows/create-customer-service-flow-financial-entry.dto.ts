import {
  IsString,
  IsOptional,
  IsNumber,
  IsIn,
  MaxLength,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

const ENTRY_TYPES = ['revenue', 'cost'] as const;

export class CreateCustomerServiceFlowFinancialEntryDto {
  @ApiProperty({
    description: 'Tipo do lançamento',
    enum: ENTRY_TYPES,
    example: 'revenue',
  })
  @IsString()
  @IsIn(ENTRY_TYPES)
  type!: (typeof ENTRY_TYPES)[number];

  @ApiProperty({
    description: 'Valor do lançamento',
    example: 1500.5,
  })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  amount!: number;

  @ApiProperty({
    description: 'Código da moeda (ISO 4217)',
    example: 'BRL',
    maxLength: 3,
  })
  @IsString()
  @MaxLength(3)
  currency!: string;

  @ApiProperty({
    description: 'Data do lançamento (YYYY-MM-DD)',
    example: '2026-02-11',
  })
  @IsString()
  entryDate!: string;

  @ApiPropertyOptional({
    description: 'Descrição do lançamento',
    example: 'Pagamento parcela 1',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({
    description: 'Referência externa (ex: ID da fatura, centro de custo)',
    example: 'INV-2026-001',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  reference?: string;
}
