import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  MinLength,
  MaxLength,
  IsNumber,
  Min,
  IsBoolean,
  IsOptional,
  Matches,
  Length,
} from 'class-validator';

export class CreateProductDto {
  @ApiProperty({
    description: 'Nome do produto',
    example: 'Plano Premium',
    minLength: 3,
    maxLength: 100,
  })
  @IsString()
  @IsNotEmpty({ message: 'Nome é obrigatório' })
  @MinLength(3, { message: 'Nome deve ter no mínimo 3 caracteres' })
  @MaxLength(100, { message: 'Nome deve ter no máximo 100 caracteres' })
  name!: string;

  @ApiProperty({
    description: 'Descrição detalhada do produto',
    example: 'Plano premium com todas as funcionalidades disponíveis',
  })
  @IsString()
  @IsNotEmpty({ message: 'Descrição é obrigatória' })
  description!: string;

  @ApiProperty({
    description: 'Slug único do produto (lowercase, sem espaços)',
    example: 'plano-premium',
    minLength: 3,
    maxLength: 100,
  })
  @IsString()
  @IsNotEmpty({ message: 'Slug é obrigatório' })
  @MinLength(3, { message: 'Slug deve ter no mínimo 3 caracteres' })
  @MaxLength(100, { message: 'Slug deve ter no máximo 100 caracteres' })
  @Matches(/^[a-z0-9-]+$/, {
    message: 'Slug deve conter apenas letras minúsculas, números e hífens',
  })
  slug!: string;

  @ApiProperty({
    description: 'Preço do produto',
    example: 99.9,
    minimum: 0,
  })
  @IsNumber({}, { message: 'Preço deve ser um número' })
  @Min(0, { message: 'Preço deve ser maior ou igual a 0' })
  price!: number;

  @ApiPropertyOptional({
    description: 'Código da moeda (3 caracteres maiúsculos)',
    example: 'BRL',
    default: 'BRL',
  })
  @IsOptional()
  @IsString()
  @Length(3, 3, { message: 'Moeda deve ter exatamente 3 caracteres' })
  @Matches(/^[A-Z]{3}$/, {
    message: 'Moeda deve conter apenas letras maiúsculas',
  })
  currency?: string;

  @ApiPropertyOptional({
    description: 'Se o produto está disponível para aquisição',
    example: true,
    default: true,
  })
  @IsOptional()
  @IsBoolean({ message: 'isAvailable deve ser um booleano' })
  isAvailable?: boolean;
}
