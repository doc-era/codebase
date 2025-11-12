import {
  IsString,
  MinLength,
  MaxLength,
  IsArray,
  ArrayMinSize,
  IsOptional,
} from 'class-validator';

export class UpdatePermissionSetDto {
  @IsOptional()
  @IsString({ message: 'Nome deve ser uma string' })
  @MinLength(3, { message: 'Nome deve ter pelo menos 3 caracteres' })
  @MaxLength(100, { message: 'Nome deve ter no máximo 100 caracteres' })
  name?: string;

  @IsOptional()
  @IsString({ message: 'Descrição deve ser uma string' })
  @MinLength(3, { message: 'Descrição deve ter pelo menos 3 caracteres' })
  @MaxLength(255, { message: 'Descrição deve ter no máximo 255 caracteres' })
  description?: string;

  @IsOptional()
  @IsArray({ message: 'IDs de permissões deve ser um array' })
  @ArrayMinSize(1, { message: 'Deve haver pelo menos um ID de permissão' })
  permissionIds?: string[];
}
