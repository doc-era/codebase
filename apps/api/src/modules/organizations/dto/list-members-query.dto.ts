import {
  IsOptional,
  IsString,
  IsBoolean,
  IsUUID,
  IsIn,
  Min,
  Max,
} from 'class-validator';
import { Type, Transform } from 'class-transformer';

export class ListMembersQueryDto {
  @IsOptional()
  @Type(() => Number)
  @Min(1, { message: 'Página deve ser no mínimo 1' })
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @Min(1, { message: 'Limite deve ser no mínimo 1' })
  @Max(100, { message: 'Limite deve ser no máximo 100' })
  limit?: number = 10;

  @IsOptional()
  @IsString({ message: 'Busca deve ser uma string' })
  search?: string;

  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true' || value === true) return true;
    if (value === 'false' || value === false) return false;
    return undefined;
  })
  @IsBoolean({ message: 'isActive deve ser um booleano' })
  isActive?: boolean;

  @IsOptional()
  @IsUUID('4', { message: 'permissionSetId deve ser um UUID válido' })
  permissionSetId?: string;

  @IsOptional()
  @IsIn(['firstName', 'lastName', 'email', 'joinedAt'], {
    message: 'Campo de ordenação inválido',
  })
  sortBy?: string = 'joinedAt';

  @IsOptional()
  @IsIn(['ASC', 'DESC'], { message: 'Direção de ordenação inválida' })
  sortOrder?: 'ASC' | 'DESC' = 'DESC';
}
