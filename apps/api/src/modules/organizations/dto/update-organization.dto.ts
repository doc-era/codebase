import { locales, type Locale } from '@doc-era/i18n';
import {
  IsIn,
  IsTimeZone,
  ValidateIf,
  IsString,
  IsNotEmpty,
  MinLength,
  MaxLength,
  IsOptional,
  Validate,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';
import { isValidDocument } from '../../../shared/validators/document.validator';

@ValidatorConstraint({ name: 'IsValidDocument', async: false })
class IsValidDocumentConstraint implements ValidatorConstraintInterface {
  validate(document: string) {
    if (!document) return true; // Optional field
    return isValidDocument(document);
  }

  defaultMessage() {
    return 'validation.organizations.documentInvalid';
  }
}

export class UpdateOrganizationDto {
  @IsString({ message: 'validation.organizations.nameMustBeString' })
  @IsNotEmpty({ message: 'validation.organizations.nameRequired' })
  @MinLength(2, { message: 'validation.organizations.nameMin' })
  @MaxLength(100, { message: 'validation.organizations.nameMax' })
  name!: string;

  @IsOptional()
  @IsString({ message: 'validation.organizations.legalNameString' })
  @MaxLength(200, { message: 'validation.organizations.legalNameMax' })
  legalName?: string;

  @IsOptional()
  @IsString({ message: 'validation.organizations.documentString' })
  @Validate(IsValidDocumentConstraint)
  document?: string;

  /** Language of org-wide content (customer/signer emails, portal). */
  @ValidateIf((o) => o.defaultLanguage !== undefined)
  @IsIn(locales, { message: 'validation.invalidLanguage' })
  defaultLanguage?: Locale;

  /** IANA time zone, e.g. America/Sao_Paulo. */
  @ValidateIf((o) => o.timezone !== undefined)
  @IsTimeZone({ message: 'validation.invalidTimeZone' })
  timezone?: string;
}
