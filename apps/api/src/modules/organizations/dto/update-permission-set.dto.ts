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
  @IsString({ message: 'validation.organizations.nameMustBeString' })
  @MinLength(3, { message: 'validation.organizations.nameMin3' })
  @MaxLength(100, { message: 'validation.organizations.nameMax' })
  name?: string;

  @IsOptional()
  @IsString({ message: 'validation.organizations.descriptionMustBeString' })
  @MinLength(3, { message: 'validation.organizations.descriptionMin3' })
  @MaxLength(255, { message: 'validation.organizations.descriptionMax255' })
  description?: string;

  @IsOptional()
  @IsArray({ message: 'validation.organizations.permissionIdsArray' })
  @ArrayMinSize(1, { message: 'validation.organizations.permissionIdsMin' })
  permissionIds?: string[];
}
