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
  @IsString({ message: 'validation.documents.nameString' })
  @MinLength(2, { message: 'validation.organizations.nameMin' })
  @MaxLength(255, { message: 'validation.documents.nameMax' })
  name!: string;

  @ApiPropertyOptional({
    description: 'Email do cliente',
    example: 'joao.silva@example.com',
    maxLength: 255,
  })
  @IsOptional()
  @IsEmail({}, { message: 'validation.customers.emailInvalid' })
  @MaxLength(255, { message: 'validation.customers.emailMax' })
  email?: string;

  @ApiPropertyOptional({
    description: 'Telefone do cliente',
    example: '+5511999999999',
    maxLength: 50,
  })
  @IsOptional()
  @IsString({ message: 'validation.customers.phoneString' })
  @MaxLength(50, { message: 'validation.customers.phoneMax' })
  phone?: string;

  @ApiPropertyOptional({
    description: 'CPF ou CNPJ do cliente',
    example: '12345678900',
    maxLength: 50,
  })
  @IsOptional()
  @IsString({ message: 'validation.customers.documentString' })
  @MaxLength(50, { message: 'validation.customers.documentMax' })
  document?: string;

  @ApiPropertyOptional({
    description: 'Se o cliente está ativo',
    example: true,
    default: true,
  })
  @IsOptional()
  @IsBoolean({ message: 'validation.workflows.isActiveBoolean' })
  isActive?: boolean;

  @ApiPropertyOptional({
    description: 'Campos dinâmicos do cliente',
    example: { birthDate: '1990-01-01', childrenCount: 2 },
  })
  @IsOptional()
  @IsObject({ message: 'validation.customers.metadataObject' })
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
