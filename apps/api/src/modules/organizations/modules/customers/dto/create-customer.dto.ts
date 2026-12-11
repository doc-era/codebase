import { locales, type Locale } from '@doc-era/i18n';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsIn,
  IsEmail,
  IsBoolean,
  IsObject,
  MinLength,
  MaxLength,
} from 'class-validator';

export class CreateCustomerDto {
  @ApiProperty({
    description: 'Nome do cliente',
    example: 'João Silva',
    minLength: 2,
    maxLength: 255,
  })
  @IsString({ message: 'Nome deve ser uma string' })
  @MinLength(2, { message: 'Nome deve ter pelo menos 2 caracteres' })
  @MaxLength(255, { message: 'Nome deve ter no máximo 255 caracteres' })
  name!: string;

  @ApiPropertyOptional({
    description: 'Email do cliente',
    example: 'joao.silva@example.com',
    maxLength: 255,
  })
  @IsOptional()
  @IsEmail({}, { message: 'Email deve ser um email válido' })
  @MaxLength(255, { message: 'Email deve ter no máximo 255 caracteres' })
  email?: string;

  @ApiPropertyOptional({
    description: 'Telefone do cliente',
    example: '+5511999999999',
    maxLength: 50,
  })
  @IsOptional()
  @IsString({ message: 'Telefone deve ser uma string' })
  @MaxLength(50, { message: 'Telefone deve ter no máximo 50 caracteres' })
  phone?: string;

  @ApiPropertyOptional({
    description: 'CPF ou CNPJ do cliente',
    example: '12345678900',
    maxLength: 50,
  })
  @IsOptional()
  @IsString({ message: 'Documento deve ser uma string' })
  @MaxLength(50, { message: 'Documento deve ter no máximo 50 caracteres' })
  document?: string;

  @ApiPropertyOptional({
    description: 'Se o cliente está ativo',
    example: true,
    default: true,
  })
  @IsOptional()
  @IsBoolean({ message: 'isActive deve ser um booleano' })
  isActive?: boolean;

  @ApiPropertyOptional({
    description: 'Campos dinâmicos do cliente',
    example: { birthDate: '1990-01-01', childrenCount: 2 },
  })
  @IsOptional()
  @IsObject({ message: 'Metadata deve ser um objeto' })
  metadata?: Record<string, any>;

  @ApiPropertyOptional({
    description:
      'Idioma do portal e dos emails do cliente; null = padrão da organização',
    enum: locales,
    nullable: true,
  })
  @IsOptional()
  @IsIn(locales, { message: 'validation.invalidLanguage' })
  language?: Locale | null;
}
