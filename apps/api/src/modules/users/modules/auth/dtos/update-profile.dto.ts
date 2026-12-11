import { locales, type Locale } from '@doc-era/i18n';
import { ApiProperty } from '@nestjs/swagger';
import {
  IsIn,
  IsOptional,
  IsString,
  MinLength,
  MaxLength,
  Matches,
  ValidateIf,
  ValidatorConstraint,
  ValidatorConstraintInterface,
  Validate,
} from 'class-validator';
import { isValidCPF } from '../../../../../shared/validators/document.validator';
import { cleanDocument } from '../../../../../shared/validators/document.validator';

@ValidatorConstraint({ name: 'isValidCPF', async: false })
export class IsValidCPFConstraint implements ValidatorConstraintInterface {
  validate(cpf: string) {
    if (!cpf) return true; // Allow empty/null values (handled by @IsOptional)
    const cleanCPF = cleanDocument(cpf);
    return isValidCPF(cleanCPF);
  }

  defaultMessage() {
    return 'validation.portal.signatures.cpfInvalid';
  }
}

export class UpdateProfileDto {
  @ApiProperty({
    description: 'Primeiro nome do usuário',
    example: 'João',
    required: false,
    minLength: 2,
    maxLength: 100,
  })
  @IsOptional()
  @IsString({ message: 'validation.auth.profileFirstNameString' })
  @MinLength(2, { message: 'validation.auth.profileFirstNameMin' })
  @MaxLength(100, {
    message: 'validation.auth.profileFirstNameMax',
  })
  firstName?: string;

  @ApiProperty({
    description: 'Sobrenome do usuário',
    example: 'Silva',
    required: false,
    minLength: 2,
    maxLength: 100,
  })
  @IsOptional()
  @IsString({ message: 'validation.auth.profileLastNameString' })
  @MinLength(2, { message: 'validation.auth.profileLastNameMin' })
  @MaxLength(100, {
    message: 'validation.auth.profileLastNameMax',
  })
  lastName?: string;

  @ApiProperty({
    description: 'Telefone do usuário (formato internacional)',
    example: '+5511999999999',
    required: false,
  })
  @IsOptional()
  @IsString({ message: 'validation.auth.phoneString' })
  @Matches(/^[+]?[1-9][\d]{0,15}$/, {
    message: 'validation.auth.phoneFormat',
  })
  phone?: string;

  @ApiProperty({
    description: 'CPF do usuário',
    example: '123.456.789-00',
    required: false,
  })
  @IsOptional()
  @ValidateIf((o) => o.cpf !== null && o.cpf !== undefined && o.cpf !== '')
  @IsString({ message: 'validation.auth.cpfString' })
  @Validate(IsValidCPFConstraint)
  cpf?: string;

  @ApiProperty({
    description: 'Idioma da interface e dos emails do usuário',
    enum: locales,
    required: false,
  })
  // Optional, but not nullable (the column is NOT NULL)
  @ValidateIf((o) => o.language !== undefined)
  @IsIn(locales, { message: 'validation.invalidLanguage' })
  language?: Locale;
}
