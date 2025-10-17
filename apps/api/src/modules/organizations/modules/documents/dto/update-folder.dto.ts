import {
  IsString,
  IsOptional,
  IsUUID,
  MaxLength,
  IsArray,
} from 'class-validator';

export class UpdateFolderDto {
  @IsOptional()
  @IsString({ message: 'Nome deve ser uma string' })
  @MaxLength(255, { message: 'Nome deve ter no máximo 255 caracteres' })
  name?: string;

  @IsOptional()
  @IsString({ message: 'Descrição deve ser uma string' })
  description?: string;

  @IsOptional()
  @IsArray({ message: 'Departamentos deve ser um array' })
  @IsUUID('4', {
    each: true,
    message: 'Cada departamento deve ser um UUID válido',
  })
  departmentIds?: string[];
}
