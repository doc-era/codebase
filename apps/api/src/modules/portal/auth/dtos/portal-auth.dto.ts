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
  @IsString({ message: 'validation.portal.auth.documentString' })
  @IsNotEmpty({ message: 'validation.portal.auth.documentRequired' })
  @MaxLength(30, { message: 'validation.portal.auth.documentInvalid' })
  document!: string;

  @ApiProperty()
  @IsString({ message: 'validation.portal.auth.passwordString' })
  @IsNotEmpty({ message: 'validation.portal.auth.passwordRequired' })
  @MaxLength(255, { message: 'validation.portal.auth.passwordMax' })
  password!: string;
}

export class PortalForgotPasswordDto {
  @ApiProperty({ example: '529.982.247-25' })
  @IsString({ message: 'validation.portal.auth.documentString' })
  @IsNotEmpty({ message: 'validation.portal.auth.documentRequired' })
  @MaxLength(30, { message: 'validation.portal.auth.documentInvalid' })
  document!: string;
}

/** Body of activation and password reset: a link token plus the new password. */
export class PortalSetPasswordDto {
  @ApiProperty()
  @IsString({ message: 'validation.portal.auth.tokenString' })
  @IsNotEmpty({ message: 'validation.portal.auth.tokenRequired' })
  @MaxLength(200, { message: 'validation.portal.auth.tokenInvalid' })
  token!: string;

  @ApiProperty(passwordRules)
  @IsString({ message: 'validation.portal.auth.passwordString' })
  @IsNotEmpty({ message: 'validation.portal.auth.passwordRequired' })
  @MinLength(8, { message: 'validation.portal.auth.passwordMin' })
  @MaxLength(255, { message: 'validation.portal.auth.passwordMax' })
  password!: string;
}

export class PortalLanguageDto {
  @ApiProperty({ enum: locales })
  @IsIn(locales, { message: 'validation.invalidLanguage' })
  language!: Locale;
}
