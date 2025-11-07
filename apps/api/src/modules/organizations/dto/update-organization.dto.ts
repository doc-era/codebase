import {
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
    return 'CPF ou CNPJ inválido';
  }
}

export class UpdateOrganizationDto {
  @IsString({ message: 'Nome deve ser uma string' })
  @IsNotEmpty({ message: 'Nome é obrigatório' })
  @MinLength(2, { message: 'Nome deve ter pelo menos 2 caracteres' })
  @MaxLength(100, { message: 'Nome deve ter no máximo 100 caracteres' })
  name!: string;

  @IsOptional()
  @IsString({ message: 'Razão social deve ser uma string' })
  @MaxLength(200, { message: 'Razão social deve ter no máximo 200 caracteres' })
  legalName?: string;

  @IsOptional()
  @IsString({ message: 'Documento deve ser uma string' })
  @Validate(IsValidDocumentConstraint)
  document?: string;
}
