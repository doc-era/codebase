import { locales, type Locale } from '@doc-era/i18n';
import {
  IsIn,
  IsNotEmpty,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

const passwordRules = {
  minLength: 8,
};

export class PortalLoginDto {
  @ApiProperty({ example: '529.982.247-25' })
  @IsString({ message: 'CPF/CNPJ deve ser uma string' })
  @IsNotEmpty({ message: 'CPF/CNPJ é obrigatório' })
  @MaxLength(30, { message: 'CPF/CNPJ inválido' })
  document!: string;

  @ApiProperty()
  @IsString({ message: 'Senha deve ser uma string' })
  @IsNotEmpty({ message: 'Senha é obrigatória' })
  @MaxLength(255, { message: 'Senha não pode exceder 255 caracteres' })
  password!: string;
}

export class PortalForgotPasswordDto {
  @ApiProperty({ example: '529.982.247-25' })
  @IsString({ message: 'CPF/CNPJ deve ser uma string' })
  @IsNotEmpty({ message: 'CPF/CNPJ é obrigatório' })
  @MaxLength(30, { message: 'CPF/CNPJ inválido' })
  document!: string;
}

/** Body of activation and password reset: a link token plus the new password. */
export class PortalSetPasswordDto {
  @ApiProperty()
  @IsString({ message: 'Token deve ser uma string' })
  @IsNotEmpty({ message: 'Token é obrigatório' })
  @MaxLength(200, { message: 'Token inválido' })
  token!: string;

  @ApiProperty(passwordRules)
  @IsString({ message: 'Senha deve ser uma string' })
  @IsNotEmpty({ message: 'Senha é obrigatória' })
  @MinLength(8, { message: 'Senha deve ter pelo menos 8 caracteres' })
  @MaxLength(255, { message: 'Senha não pode exceder 255 caracteres' })
  password!: string;
}

export class PortalLanguageDto {
  @ApiProperty({ enum: locales })
  @IsIn(locales, { message: 'validation.invalidLanguage' })
  language!: Locale;
}
