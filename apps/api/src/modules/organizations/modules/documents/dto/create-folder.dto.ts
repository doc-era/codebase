import {
  IsString,
  IsOptional,
  IsUUID,
  MaxLength,
  IsArray,
} from 'class-validator';

export class CreateFolderDto {
  @IsString({ message: 'Nome deve ser uma string' })
  @MaxLength(255, { message: 'Nome deve ter no máximo 255 caracteres' })
  name!: string;

  @IsOptional()
  @IsString({ message: 'Descrição deve ser uma string' })
  description?: string;

  @IsOptional()
  @IsUUID('4', { message: 'ID da pasta pai deve ser um UUID válido' })
  parentFolderId?: string;

  @IsOptional()
  @IsArray({ message: 'Departamentos deve ser um array' })
  @IsUUID('4', {
    each: true,
    message: 'Cada departamento deve ser um UUID válido',
  })
  departmentIds?: string[];
}
