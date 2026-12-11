import { IsArray, IsUUID, ArrayMinSize } from 'class-validator';

export class UpdateMemberPermissionSetsDto {
  @IsArray({ message: 'validation.organizations.permissionSetIdsArray' })
  @ArrayMinSize(1, {
    message: 'validation.organizations.permissionSetIdsMin',
  })
  @IsUUID('4', {
    each: true,
    message: 'validation.organizations.permissionSetIdsEachUuid',
  })
  permissionSetIds!: string[];
}
