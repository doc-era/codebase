import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { locales, type Locale } from '@doc-era/i18n';

export class UpdateSignerLanguageDto {
  @ApiProperty({
    description: 'Language of the signing page and emails for this signer',
    enum: locales,
  })
  @IsIn(locales, { message: 'validation.invalidLanguage' })
  language!: Locale;
}
