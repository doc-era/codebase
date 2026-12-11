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
  @Min(1, { message: 'validation.organizations.pageMin' })
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @Min(1, { message: 'validation.organizations.limitMin' })
  @Max(100, { message: 'validation.organizations.limitMax' })
  limit?: number = 10;

  @IsOptional()
  @IsString({ message: 'validation.organizations.searchString' })
  search?: string;

  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true' || value === true) return true;
    if (value === 'false' || value === false) return false;
    return undefined;
  })
  @IsBoolean({ message: 'validation.organizations.isActiveBoolean' })
  isActive?: boolean;

  @IsOptional()
  @IsUUID('4', { message: 'validation.organizations.permissionSetIdUuid' })
  permissionSetId?: string;

  @IsOptional()
  @IsIn(['firstName', 'lastName', 'email', 'joinedAt'], {
    message: 'validation.organizations.sortByInvalid',
  })
  sortBy?: string = 'joinedAt';

  @IsOptional()
  @IsIn(['ASC', 'DESC'], {
    message: 'validation.organizations.sortOrderInvalid',
  })
  sortOrder?: 'ASC' | 'DESC' = 'DESC';
}
